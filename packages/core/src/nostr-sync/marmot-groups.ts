/** Headless lifecycle only. No SplitSats application rumor kinds are defined here. */
import {
  ADDRESSABLE_KEY_PACKAGE_KIND, createInboxRelayListEvent, createNip65RelayListEvent,
  Proposals, selectCurrentKeyPackages, type MarmotClient, type MarmotGroup,
} from '@internet-privacy/marmot-ts';
import type { AccountStorage } from './marmot-storage.js';
import type { marmotNetwork } from './marmot-network.js';
import { relayUrls } from './relay-url.js';

export interface RelayLists {
  lookup: string[];
  write: string[];
  inbox: string[];
}

export class MarmotGroups {
  private readonly inactive = new Set<string>();
  private running = false;
  private readonly accepting = new Set<string>();
  private readonly joiningTimers = new Set<() => void>();

  constructor(private client: MarmotClient, private network: ReturnType<typeof marmotNetwork>,
    private storage: AccountStorage, private lists: RelayLists,
    private allowRelay: (url: string) => boolean) {}

  private approved(relays: string[]) {
    const urls = relayUrls(relays);
    if (!urls.every(this.allowRelay)) throw new Error('Unapproved relay');
    return urls;
  }

  async publishRelayLists() {
    const pubkey = await this.client.signer.getPublicKey();
    const urls = relayUrls([...this.lists.lookup, ...this.lists.write]);
    const write = createNip65RelayListEvent({ pubkey, relays: this.lists.write, usage: 'write' });
    const inbox = createInboxRelayListEvent({ pubkey, relays: this.lists.inbox });
    return {
      write: await this.network.publish(urls, await this.client.signer.signEvent(write)),
      inbox: await this.network.publish(urls, await this.client.signer.signEvent(inbox)),
    };
  }

  async ensureKeyPackage() {
    await this.client.keyPackages.ensurePublished({ relays: this.lists.write });
  }

  async create(name: string, relays: string[]) {
    if (!name.trim()) throw new Error('Missing group name');
    const group = await this.client.groups.create(name, { relays: this.approved(relays) });
    await this.activate(group);
    return group.idStr;
  }

  async discover(groupId: string, pubkey: string) {
    const write = await this.network.getWriteRelays(pubkey);
    if (!write.length) return [];
    const packages = await this.network.request(this.approved(write), {
      authors: [pubkey], kinds: [ADDRESSABLE_KEY_PACKAGE_KIND, 5],
    });
    const group = await this.client.groups.get(groupId);
    return selectCurrentKeyPackages(packages).map(event => ({ event, ...group.evaluateKeyPackage(event) }));
  }

  async invite(groupId: string, pubkey: string, packageId?: string) {
    const selected = (await this.discover(groupId, pubkey)).find(p =>
      p.eligible && !p.alreadyMember && (packageId === undefined || p.event.id === packageId));
    if (!selected) throw new Error('No eligible key package');
    this.approved(await this.network.getUserInboxRelays(pubkey));
    const commit = await this.client.groups.invite(groupId, selected.event);
    const group = await this.client.groups.get(groupId);
    return { commit, pending: group.pendingWelcomes.some(w => w.recipient.pubkey === pubkey) };
  }

  async retryWelcome(groupId: string, pubkey: string) {
    return (await (await this.client.groups.get(groupId)).retryWelcome(pubkey)).kind;
  }

  async invitations() {
    const unread = await this.client.invites.getUnread();
    return Promise.all(unread.map(async invite => ({
      id: invite.id, inviter: invite.pubkey, joinable: await this.client.canJoinInvite(invite),
    })));
  }

  private async unread(id: string) {
    const invite = (await this.client.invites.getUnread()).find(i => i.id === id);
    if (!invite) throw new Error('Invitation unavailable');
    return invite;
  }

  async preview(id: string) {
    const invite = await this.unread(id);
    return { inviter: invite.pubkey, ...await this.client.previewWelcome(invite) };
  }

  async decline(id: string) {
    if (this.accepting.has(id)) throw new Error('Join in progress');
    await this.client.invites.markAsRead((await this.unread(id)).id);
  }

  // Marmot publishes a replacement inside joinGroupFromWelcome. Two events in
  // one slot and second are ordered by lowest id, which can retain the used key.
  private async waitForNextSlotSecond() {
    let last = 0;
    for (const pkg of await this.client.keyPackages.list()) {
      if (pkg.identifier !== this.storage.clientId) continue;
      for (const event of pkg.published ?? []) last = Math.max(last, event.created_at);
    }
    const delay = (last + 1) * 1000 - Date.now();
    if (delay <= 0) return;
    if (delay > 1000) throw new Error('Local clock behind key package');
    await new Promise<void>((resolve, reject) => {
      const cancel = () => { clearTimeout(timer); reject(new Error('Join interrupted')); };
      const timer = setTimeout(() => { this.joiningTimers.delete(cancel); resolve(); }, delay + 1);
      this.joiningTimers.add(cancel);
    });
  }

  async accept(id: string, expectedInviter: string) {
    if (this.accepting.has(id)) throw new Error('Join in progress');
    this.accepting.add(id);
    try {
      const invite = await this.unread(id);
      const preview = await this.client.previewWelcome(invite);
      if (invite.pubkey !== expectedInviter || !preview.groupId || !preview.group)
        throw new Error('Unconfirmed invitation');
      this.approved(preview.group.relays);
      await this.waitForNextSlotSecond();
      if (!this.running) throw new Error('Client paused');
      await this.storage.setJoining(preview.groupId, true);
      const { group } = await this.client.joinGroupFromWelcome({ welcomeRumor: invite });
      await this.client.invites.markAsRead(id);
      await this.finishJoin(group);
      await this.activate(group);
      return group.idStr;
    } finally { this.accepting.delete(id); }
  }

  private async finishJoin(group: MarmotGroup) {
    await group.selfUpdate();
    await this.ensureKeyPackage();
    await this.storage.setJoining(group.idStr, false);
  }

  async remove(groupId: string, pubkey: string) {
    if (pubkey === await this.client.signer.getPublicKey()) throw new Error('Use leave for self');
    return this.client.groups.commit(groupId, { extraProposals: [Proposals.proposeRemoveUser(pubkey)] });
  }

  async rotate(groupId: string) { return (await this.client.groups.get(groupId)).selfUpdate(); }
  async list() { return (await this.client.groups.loadAll()).map(g => g.snapshot); }
  async load(id: string) { return (await this.client.groups.get(id)).snapshot; }
  async members(id: string) { return [...(await this.load(id)).members]; }

  async leave(id: string) {
    const result = await this.client.groups.leave(id);
    this.inactive.delete(id);
    return result;
  }

  /** Local purge is distinct from a protocol-level disband. */
  async destroyLocal(id: string) {
    await this.client.groups.destroy(id);
    this.inactive.delete(id);
    await this.storage.setJoining(id, false);
  }

  async disband(id: string) { return (await this.client.groups.get(id)).disband(); }
  async enableDisbanding(id: string) { return (await this.client.groups.get(id)).enableDisbanding(); }

  private async activate(group: MarmotGroup) {
    if (!this.running || this.inactive.has(group.idStr) || group.status !== 'active') return;
    this.approved(group.relays ?? []);
    // The SDK keeps retrying failed backfills. Bound the initial wait so a broken
    // route cannot block a subsequent pause or disposal indefinitely.
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        this.client.groups.connect(group.id),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error('Group connection timed out')), 30_000);
        }),
      ]);
    } catch (error) {
      this.client.groups.disconnect(group.id);
      throw error;
    } finally { clearTimeout(timer); }
  }

  async setActive(id: string, active: boolean) {
    if (!active) {
      this.inactive.add(id);
      this.client.groups.disconnect(id);
    } else {
      this.inactive.delete(id);
      await this.activate(await this.client.groups.get(id));
    }
  }

  async restore() {
    this.running = true;
    await this.client.keyPackages.finalizeConsumptions();
    const pending = new Set(await this.storage.pendingJoins());
    for (const id of await this.client.groups.listIds()) {
      const group = await this.client.groups.get(id);
      if (group.status !== 'active' || this.inactive.has(group.idStr)) continue;
      await group.retryPendingPublication();
      if (pending.has(group.idStr)) await this.finishJoin(group);
      await this.activate(group);
    }
  }

  suspend() {
    this.running = false;
    for (const cancel of this.joiningTimers) cancel();
    this.joiningTimers.clear();
    this.client.groups.disconnectAll();
  }
}
