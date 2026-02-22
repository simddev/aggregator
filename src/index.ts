import { setUser } from "./config";
// If your setup uses NodeNext/ESM, use this instead:
// import { setUser } from "./config.js";

type CommandHandler = (cmdName: string, ...args: string[]) => void;
type CommandsRegistry = Record<string, CommandHandler>;

function handlerLogin(cmdName: string, ...args: string[]): void {
  if (args.length === 0) {
    throw new Error("username is required");
  }

  const username = args[0];
  setUser(username);
  console.log(`User has been set to ${username}`);
}

function registerCommand(
  registry: CommandsRegistry,
  cmdName: string,
  handler: CommandHandler
): void {
  registry[cmdName] = handler;
}

function runCommand(
  registry: CommandsRegistry,
  cmdName: string,
  ...args: string[]
): void {
  const handler = registry[cmdName];
  if (!handler) {
    throw new Error(`unknown command: ${cmdName}`);
  }

  handler(cmdName, ...args);
}

function main(): void {
  const registry: CommandsRegistry = {};

  registerCommand(registry, "login", handlerLogin);

  // process.argv usually looks like:
  // [node, script, ...actualArgs]
  const args = process.argv.slice(2);

  if (args.length < 1) {
    console.error("not enough arguments provided");
    process.exit(1);
  }

  const cmdName = args[0];
  const cmdArgs = args.slice(1);

  try {
    runCommand(registry, cmdName, ...cmdArgs);
  } catch (err) {
    if (err instanceof Error) {
      console.error(err.message);
    } else {
      console.error("something went wrong");
    }
    process.exit(1);
  }
}

main();
