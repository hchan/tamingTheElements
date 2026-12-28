import { EntityFlag, type AssistTeamView, type RenderCharacter, type RenderView } from '@core/index';

/**
 * The render view the fighter bodies draw from. A called partner stays `benched` in the sim ("on screen" is assist state,
 * FUN-DESIGN 2.31b) and the body layers hide a benched hero, so here it comes without that flag. The HUD and every other
 * reader keep the raw view. View only.
 */
export function assistStageView(view: RenderView, assist: () => readonly AssistTeamView[]): RenderView {
  const shown = {} as RenderCharacter;
  const stage = Object.create(view) as RenderView;
  stage.forEachCharacter = (visit) => {
    const teams = assist();
    view.forEachCharacter((c) => {
      const called = teams.some((t) => t.assistant === c.id);
      visit(called ? Object.assign(shown, c, { flags: c.flags & ~EntityFlag.benched }) : c);
    });
  };
  return stage;
}

/**
 * The assist teams the HUD chips draw from. A knockout auto-swap (or any swap) can put the called partner in play while the sim
 * only ends the call on the next unfrozen tick (the whole KO hit-stop later), so the chip would read ASSIST IN / ON about the
 * hero now fighting. A call whose assistant is no longer a living benched hero is over. View only.
 */
export function assistsStillOut(view: RenderView, teams: readonly AssistTeamView[]): readonly AssistTeamView[] {
  if (teams.every((t) => t.assistant < 0)) return teams;
  const gone = new Set<number>();
  view.forEachCharacter((c) => {
    if ((c.flags & (EntityFlag.benched | EntityFlag.dead)) !== EntityFlag.benched) gone.add(c.id);
  });
  return teams.map((t) => (gone.has(t.assistant) ? { ...t, phase: 0, assistant: -1 } : t));
}
