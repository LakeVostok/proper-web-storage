import { right } from "either-lite";

import { WebStorageCodec } from "./types";


export const defaultStringCodec = <Value>(): WebStorageCodec<Value> => ({
	encode: (value) => right(value as unknown as string),
	decode: (raw) => right(raw as unknown as Value),
});
