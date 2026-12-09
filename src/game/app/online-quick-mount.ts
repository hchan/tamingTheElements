import { el } from '@ui/dom';
import { installTabWrap } from '@ui/tab-wrap';
import type { OnlineChat } from './online-chat';
import { mountLobbyChatDock, type LobbyChatDock } from './lobby-chat-dock';
import { createDisplayNameControl } from './display-name-control';
import { createChatSetting } from './online-chat-setting';
import { mountLobby, type MountedLobby } from './online-lobby';
import type { QuickDeps } from './online-quick-deps';
import { QUICK_BACK_ID, type QuickView } from './online-quick-view';

interface QuickExtras {
  readonly offTab: () => void;
  readonly dock: LobbyChatDock;
  readonly chat: OnlineChat;
  readonly lobby: MountedLobby | undefined;
}

interface QuickExtrasOptions {
  readonly view: QuickView;
  readonly deps: QuickDeps;
  readonly nameNow: () => string;
  readonly setName: (n: string) => void;
}

/** The parts of the Online screen built around the view: tab wrap, chat dock and setting, display name, the lobby list. */
export function mountQuickExtras(o: QuickExtrasOptions): QuickExtras {
  const { view, deps, nameNow } = o;
  const offTab = installTabWrap(() => view.root);
  const dock = mountLobbyChatDock(view.root, deps.now);
  const chat = dock.chat;
  view.root.querySelector('#quickPick')?.after(createChatSetting(chat));
  if (deps.nameStorage && (deps.lobby || deps.liveLobby)) {
    view.root.querySelector(`#${QUICK_BACK_ID}`)?.before(createDisplayNameControl(deps.nameStorage, nameNow(), o.setName).root);
  }
  let lobby: MountedLobby | undefined;
  if (deps.lobby) {
    const holder = el('div');
    lobby = mountLobby(holder, { ...deps.lobby, name: nameNow, onState: (s) => { dock.sync(s); } });
    view.root.querySelector(`#${QUICK_BACK_ID}`)?.before(lobby.view.root);
  }
  return { offTab, dock, chat, lobby };
}
