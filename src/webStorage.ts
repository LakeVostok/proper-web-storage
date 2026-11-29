import { Either, left, right } from "either-lite"

import { defaultStringCodec } from "./defaultStringCodec";
import { getFailureTupple } from "./getFailureTupple";
import { getCodecFailure } from "./getCodecFailure";

import { WebStorage, WebStorageCodec, WebStorageFailure } from "./types";


export function webStorage(getStorage: () => Storage): WebStorage<string>;
export function webStorage<Value>(getStorage: () => Storage, codec: WebStorageCodec<Value>): WebStorage<Value>;
export function webStorage<Value>(getStorage: () => Storage, codec: WebStorageCodec<Value> = defaultStringCodec()): WebStorage<Value> {
	let cached: Either<WebStorageFailure, Storage> | null = null;

	const resolveStorage = (): Either<WebStorageFailure, Storage> => {
		if (cached === null) {
			try {
				cached = right<WebStorageFailure, Storage>(getStorage());
			} catch (e) {
				cached = left(getFailureTupple(e));
			}
		}

		return cached;
	};

	return {
		getItem: (key: string) => {
			const result = resolveStorage();
			if (result.isLeft()) {
				return left(result.value);
			}

			let raw: string | null;
			try {
				raw = result.value.getItem(key);
			} catch (e) {
				return left(getFailureTupple(e));
			}

			if (raw === null) {
				return right(null);
			}

			const decoded = codec.decode(raw);
			if (decoded.isLeft()) {
				return left(getCodecFailure());
			}

			return right(decoded.value);
		},
		setItem: (key: string, value: Value) => {
			const result = resolveStorage();
			if (result.isLeft()) {
				return left(result.value);
			}

			const encoded = codec.encode(value);
			if (encoded.isLeft()) {
				return left(getCodecFailure());
			}

			try {
				result.value.setItem(key, encoded.value)
				return right(undefined);
			} catch (e) {
				return left(getFailureTupple(e));
			}
		},
		removeItem: (key: string) => {
			const result = resolveStorage();
			if (result.isLeft()) {
				return left(result.value);
			}

			try {
				result.value.removeItem(key)
				return right(undefined);
			} catch (e) {
				return left(getFailureTupple(e));
			}
		},
		clear: () => {
			const result = resolveStorage();
			if (result.isLeft()) {
				return left(result.value);
			}

			try {
				result.value.clear()
				return right(undefined);
			} catch (e) {
				return left(getFailureTupple(e));
			}
		}
	}
}
