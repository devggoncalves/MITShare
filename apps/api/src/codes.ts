import { customAlphabet } from "nanoid";
import { ROOM_CODE_ALPHABET } from "@mitshare/shared";

export function createRoomCodeGenerator(length: number) {
  const nanoid = customAlphabet(ROOM_CODE_ALPHABET, length);
  return () => nanoid();
}

export function isValidRoomCode(code: string, length = 6): boolean {
  if (code.length !== length) return false;
  for (const ch of code) {
    if (!ROOM_CODE_ALPHABET.includes(ch)) return false;
  }
  return true;
}
