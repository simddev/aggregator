import { readConfig, setUser } from "./config";
import { fetchFeed } from "./rss";
import {
  createUser,
  getUserByName,
  getUsers,
  resetUsers,
} from "./lib/db/queries/users";
import { createFeed, getFeedByURL, getFeeds } from "./lib/db/queries/feeds";
import {
  createFeedFollow,
  getFeedFollowsForUser,
} from "./lib/db/queries/feed_follows";
import type { Feed, User } from "./lib/db/schema";

type CommandHandler = (cmdName: string, ...args: string[]) => Promise<void>;
type CommandsRegistry = Record<string, CommandHandler>;
type UserCommandHandler = (
  cmdName: string,
  user: User,
  ...args: string[]
) => Promise<void>;

async function handlerLogin(cmdName: string, ...args: string[]): Promise<void> {
  if (args.length === 0) {
    throw new Error("username is required");
  }

  const username = args[0];

  const user = await getUserByName(username);
  if (!user) {
    throw new Error(`user "${username}" does not exist`);
  }

  setUser(username);
  console.log(`User has been set to ${username}`);
}

async function handlerRegister(
  cmdName: string,
  ...args: string[]
): Promise<void> {
  if (args.length === 0) {
    throw new Error("username is required");
  }

  const username = args[0];

  const existing = await getUserByName(username);
  if (existing) {
    throw new Error(`user "${username}" already exists`);
  }

  const user = await createUser(username);
  setUser(username);

  console.log(`User "${username}" was created.`);
  console.log(user);
}

function registerCommand(
  registry: CommandsRegistry,
  cmdName: string,
  handler: CommandHandler,
): void {
  registry[cmdName] = handler;
}

async function runCommand(
  registry: CommandsRegistry,
  cmdName: string,
  ...args: string[]
): Promise<void> {
  const handler = registry[cmdName];
  if (!handler) {
    throw new Error(`unknown command: ${cmdName}`);
  }

  await handler(cmdName, ...args);
}

async function handlerReset(cmdName: string, ...args: string[]): Promise<void> {
  await resetUsers();
  console.log("Users table reset.");
}

async function handlerUsers(cmdName: string, ...args: string[]): Promise<void> {
  const cfg = readConfig();
  const allUsers = await getUsers();

  for (const user of allUsers) {
    if (user.name === cfg.currentUserName) {
      console.log(`* ${user.name} (current)`);
    } else {
      console.log(`* ${user.name}`);
    }
  }
}

async function handlerAgg(cmdName: string, ...args: string[]): Promise<void> {
  const feed = await fetchFeed("https://www.wagslane.dev/index.xml");
  console.dir(feed, { depth: null });
}

async function handlerAddFeed(
  cmdName: string,
  user: User,
  ...args: string[]
): Promise<void> {
  if (args.length < 2) {
    throw new Error("usage: addfeed <name> <url>");
  }

  const [name, url] = args;

  const feed = await createFeed(name, url, user.id);
  printFeed(feed, user);

  const follow = await createFeedFollow(user.id, feed.id);
  printFeedFollow(follow);
}

async function handlerFollow(
  cmdName: string,
  user: User,
  ...args: string[]
): Promise<void> {
  if (args.length < 1) {
    throw new Error("usage: follow <url>");
  }

  const [url] = args;

  const feed = await getFeedByURL(url);
  if (!feed) {
    throw new Error(`feed not found: ${url}`);
  }

  const follow = await createFeedFollow(user.id, feed.id);
  printFeedFollow(follow);
}

async function handlerFollowing(
  cmdName: string,
  user: User,
  ...args: string[]
): Promise<void> {
  const follows = await getFeedFollowsForUser(user.id);

  for (const follow of follows) {
    console.log(`* ${follow.feedName}`);
  }
}

function printFeed(feed: Feed, user: User): void {
  console.log("Feed:");
  console.log(`  id: ${feed.id}`);
  console.log(`  createdAt: ${feed.createdAt}`);
  console.log(`  updatedAt: ${feed.updatedAt}`);
  console.log(`  name: ${feed.name}`);
  console.log(`  url: ${feed.url}`);
  console.log(`  userId: ${feed.userId}`);
  console.log(`  userName: ${user.name}`);
}

async function handlerFeeds(cmdName: string, ...args: string[]): Promise<void> {
  const rows = await getFeeds();

  for (const row of rows) {
    console.log(`* ${row.feeds.name}`);
    console.log(`  URL: ${row.feeds.url}`);
    console.log(`  User: ${row.users.name}`);
  }
}

async function getCurrentUser(): Promise<User> {
  const cfg = readConfig();

  if (!cfg.currentUserName) {
    throw new Error("no current user set");
  }

  const user = await getUserByName(cfg.currentUserName);
  if (!user) {
    throw new Error(`current user "${cfg.currentUserName}" does not exist`);
  }

  return user;
}

function printFeedFollow(feedFollow: {
  userName: string;
  feedName: string;
}): void {
  console.log(`User: ${feedFollow.userName}`);
  console.log(`Feed: ${feedFollow.feedName}`);
}

function middlewareLoggedIn(handler: UserCommandHandler): CommandHandler {
  return async (cmdName: string, ...args: string[]): Promise<void> => {
    const cfg = readConfig();

    if (!cfg.currentUserName) {
      throw new Error("no current user set");
    }

    const user = await getUserByName(cfg.currentUserName);
    if (!user) {
      throw new Error(`user "${cfg.currentUserName}" does not exist`);
    }

    await handler(cmdName, user, ...args);
  };
}

async function main(): Promise<void> {
  const registry: CommandsRegistry = {};
  registerCommand(registry, "login", handlerLogin);
  registerCommand(registry, "register", handlerRegister);
  registerCommand(registry, "reset", handlerReset);
  registerCommand(registry, "users", handlerUsers);
  registerCommand(registry, "agg", handlerAgg);
  registerCommand(registry, "feeds", handlerFeeds);
  registerCommand(registry, "addfeed", middlewareLoggedIn(handlerAddFeed));
  registerCommand(registry, "follow", middlewareLoggedIn(handlerFollow));
  registerCommand(registry, "following", middlewareLoggedIn(handlerFollowing));
  const args = process.argv.slice(2);

  if (args.length < 1) {
    console.error("not enough arguments provided");
    process.exit(1);
  }

  const cmdName = args[0];
  const cmdArgs = args.slice(1);

  try {
    await runCommand(registry, cmdName, ...cmdArgs);
  } catch (err) {
    if (err instanceof Error) {
      console.error(err.message);
    } else {
      console.error("something went wrong");
    }
    process.exit(1);
  }

  process.exit(0);
}

main();
