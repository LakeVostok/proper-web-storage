import { EnumValue } from "enumbra";
import { Either } from "either-lite";

import { WebStorageError } from "./WebStorageError";


export type WebStorageFailure = [EnumValue<WebStorageError>, unknown];

export interface WebStorage<Value> {
	getItem: (key: string) => Either<WebStorageFailure, Value | null>;
	setItem: (key: string, value: Value) => Either<WebStorageFailure, undefined>;
	removeItem: (key: string) => Either<WebStorageFailure, undefined>;
	clear: () => Either<WebStorageFailure, undefined>;
}

export interface WebStorageCodec<Value> {
	encode: (value: Value) => Either<undefined, string>;
	decode: (raw: string) => Either<undefined, Value>;
}
