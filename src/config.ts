import fs from "fs";
import os from "os";
import path from "path";

export type Config = {
  dbUrl: string;
  currentUserName?: string;
};

function getConfigFilePath(): string {
  return path.join(os.homedir(), ".gatorconfig.json");
}

function writeConfig(cfg: Config): void {
  const rawConfig: { db_url: string; current_user_name?: string } = {
    db_url: cfg.dbUrl,
  };

  if (cfg.currentUserName !== undefined) {
    rawConfig.current_user_name = cfg.currentUserName;
  }

  fs.writeFileSync(
    getConfigFilePath(),
    JSON.stringify(rawConfig, null, 2),
    { encoding: "utf-8" }
  );
}

function validateConfig(rawConfig: any): Config {
  if (typeof rawConfig !== "object" || rawConfig === null || Array.isArray(rawConfig)) {
    throw new Error("Config file is not a valid JSON object");
  }

  if (typeof rawConfig.db_url !== "string") {
    throw new Error("Config file must contain db_url as a string");
  }

  if (
    rawConfig.current_user_name !== undefined &&
    typeof rawConfig.current_user_name !== "string"
  ) {
    throw new Error("current_user_name must be a string if present");
  }

  return {
    dbUrl: rawConfig.db_url,
    currentUserName: rawConfig.current_user_name,
  };
}

export function readConfig(): Config {
  const configFilePath = getConfigFilePath();
  const fileContents = fs.readFileSync(configFilePath, { encoding: "utf-8" });
  const parsed = JSON.parse(fileContents);
  return validateConfig(parsed);
}

export function setUser(userName: string): void {
  const cfg = readConfig();
  cfg.currentUserName = userName;
  writeConfig(cfg);
}
