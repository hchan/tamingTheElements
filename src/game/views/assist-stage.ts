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
    const teams = (globalThis as { tteTmpBefore?: boolean }).tteTmpBefore ? [] : assist(); // TEMPORARY before-shot switch
    view.forEachCharacter((c) => {
      const called = teams.some((t) => t.assistant === c.id);
      visit(called ? Object.assign(shown, c, { flags: c.flags & ~EntityFlag.benched }) : c);
    });
  };
  return stage;
}
