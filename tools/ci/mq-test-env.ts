/**
 * Environment for every test run a queue tool starts (`mq-*.ts`, `merge-queue*.ts`): no `MQ_ADD_*` override. Those speak to the
 * queue tool alone; inherited by vitest, `MQ_ADD_SKIP_CHECKS=1` turned the refusal tests red, so one override forced a second.
 */
export function queueTestEnv(env: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  return Object.fromEntries(Object.entries(env).filter(([k]) => !k.startsWith('MQ_ADD_')));
}
