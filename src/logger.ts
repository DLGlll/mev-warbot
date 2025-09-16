import fs from 'fs';
import path from 'path';
import winston from 'winston';

export function makeLogger(logDir: string, level: string) {
  if (!fs.existsSync(logDir)) fs.mkdirSync(logDir, { recursive: true });
  return winston.createLogger({
    level,
    format: winston.format.json(),
    transports: [
      new winston.transports.File({ filename: path.join(logDir, 'mev-warbot.log') }),
      new winston.transports.Console({ format: winston.format.simple() })
    ]
  });
}
