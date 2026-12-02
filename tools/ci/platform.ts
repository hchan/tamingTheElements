/** The only place tools/ci reads the OS platform; TTE_PLATFORM lets tests simulate the Linux PC. */
export function currentPlatform(env: NodeJS.ProcessEnv = process.env): string {
  return env.TTE_PLATFORM ?? process.platform;
}
