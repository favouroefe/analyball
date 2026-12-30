// Field readers shared by the API-Football mappers. Each one checks a value's shape at
// runtime and throws an ApiFootballError("invalid-response") that names the field.
// `createReaders("Players")` prefixes every message, so an error says which mapper failed.

import { ApiFootballError } from "./client.ts";
import { describe, isRecord } from "./guards.ts";

export type Json = Record<string, unknown>;

export function createReaders(prefix: string) {
  function invalid(message: string): ApiFootballError {
    return new ApiFootballError("invalid-response", `${prefix}: ${message}`);
  }

  function readRecord(obj: Json, key: string, where: string): Json {
    const value = obj[key];
    if (!isRecord(value)) throw invalid(`${where}.${key} should be an object, got ${describe(value)}`);
    return value;
  }

  /** A group of stats such as `shots`. Missing → empty object, so every stat inside reads as null. */
  function readGroup(obj: Json, key: string, where: string): Json {
    const value = obj[key];
    if (value === null || value === undefined) return {};
    if (!isRecord(value)) throw invalid(`${where}.${key} should be an object, got ${describe(value)}`);
    return value;
  }

  function readId(obj: Json, key: string, where: string): number {
    const value = obj[key];
    if (!Number.isInteger(value) || (value as number) <= 0) {
      throw invalid(`${where}.${key} should be a positive whole number, got ${describe(value)}`);
    }
    return value as number;
  }

  /** A count: a whole number ≥ 0, or null when the provider gave nothing. Anything else is an error. */
  function readCount(obj: Json, key: string, where: string): number | null {
    const value = obj[key];
    if (value === null || value === undefined) return null;
    if (!Number.isInteger(value) || (value as number) < 0) {
      throw invalid(`${where}.${key} should be a whole number ≥ 0 or null, got ${describe(value)}`);
    }
    return value as number;
  }

  function readOptionalText(obj: Json, key: string): string | null {
    const value = obj[key];
    return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
  }

  return { invalid, readRecord, readGroup, readId, readCount, readOptionalText };
}
