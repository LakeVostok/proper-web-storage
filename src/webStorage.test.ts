import { describe, expect, it, vi } from "vitest";
import { left, right, type Either } from "either-lite";

import { webStorage } from "./webStorage";
import { WebStorageError } from "./WebStorageError";

import type { WebStorageCodec, WebStorageFailure } from "./types";


const createStorage = (initial: Record<string, string> = {}): Storage => {
	const map = new Map(Object.entries(initial));

	return {
		getItem: (key) => map.get(key) ?? null,
		setItem: (key, value) => {
			map.set(key, value);
		},
		removeItem: (key) => {
			map.delete(key);
		},
		clear: () => {
			map.clear();
		},
		get length() {
			return map.size;
		},
		key: (index) => [...map.keys()][index] ?? null,
	};
};

const failureOf = <Value>(result: Either<WebStorageFailure, Value>): WebStorageFailure => {
	if (!result.isLeft()) {
		throw new Error("expected Left");
	}

	return result.value;
};

const themeCodec: WebStorageCodec<"dark" | "light"> = {
	encode: (value) => right(value),
	decode: (raw) => (raw === "dark" || raw === "light")
		? right(raw)
		: left(undefined),
};

describe("webStorage", () => {
	it("round-trips values with the default codec", () => {
		const ws = webStorage(() => createStorage());

		expect(ws.setItem("a", "hello").isRight()).toBe(true);
		expect(ws.getItem("a").value).toBe("hello");
		expect(ws.removeItem("a").isRight()).toBe(true);
		expect(ws.getItem("a").value).toBe(null);
	});

	it("clear empties the storage", () => {
		const ws = webStorage(() => createStorage());
		ws.setItem("a", "1");
		ws.setItem("b", "2");

		expect(ws.clear().isRight()).toBe(true);
		expect(ws.getItem("a").value).toBe(null);
		expect(ws.getItem("b").value).toBe(null);
	});

	it("does not call the thunk again after a successful access", () => {
		const thunk = vi.fn(() => createStorage());
		const ws = webStorage(thunk);

		ws.setItem("a", "1");
		ws.getItem("a");
		ws.removeItem("a");
		ws.clear();

		expect(thunk).toHaveBeenCalledTimes(1);
	});
});

describe("storage access failures", () => {
	it("returns a classified failure for every method and memoizes it", () => {
		const err = new DOMException("denied", "SecurityError");
		const thunk = vi.fn((): Storage => {
			throw err;
		});
		const ws = webStorage(thunk);

		const results = [ws.getItem("a"), ws.setItem("a", "b"), ws.removeItem("a"), ws.clear(), ws.getItem("a")];

		expect(thunk).toHaveBeenCalledTimes(1);
		for (const result of results) {
			expect(failureOf(result)[0]).toBe(WebStorageError.SecurityError);
			expect(failureOf(result)[1]).toBe(err);
		}
	});

	it("classifies non-DOMException access errors as Unknown", () => {
		const err = new Error("boom");
		const ws = webStorage((): Storage => {
			throw err;
		});

		const failure = failureOf(ws.getItem("a"));
		expect(failure[0]).toBe(WebStorageError.Unknown);
		expect(failure[1]).toBe(err);
	});
});

describe("storage error classification", () => {
	it.each([
		["SecurityError", WebStorageError.SecurityError],
		["QuotaExceededError", WebStorageError.QuotaExceededError],
		["InvalidStateError", WebStorageError.Unknown],
	])("classifies DOMException %s", (name, expected) => {
		const err = new DOMException("boom", name);
		const ws = webStorage(() => ({
			...createStorage(),
			getItem: (): string | null => {
				throw err;
			},
		}));

		const failure = failureOf(ws.getItem("k"));
		expect(failure[0]).toBe(expected);
		expect(failure[1]).toBe(err);
	});

	it.each([
		["a plain Error", new Error("boom")],
		["a non-name object", { foo: 1 }],
	])("classifies %s as Unknown", (_label, err) => {
		const ws = webStorage(() => ({
			...createStorage(),
			setItem: (): void => {
				throw err;
			},
		}));

		const failure = failureOf(ws.setItem("k", "v"));
		expect(failure[0]).toBe(WebStorageError.Unknown);
		expect(failure[1]).toBe(err);
	});

	it("classifies name-only objects as their DOMException name (cross-realm shape)", () => {
		const err = { name: "SecurityError" };
		const ws = webStorage(() => ({
			...createStorage(),
			removeItem: (): void => {
				throw err;
			},
		}));

		const failure = failureOf(ws.removeItem("k"));
		expect(failure[0]).toBe(WebStorageError.SecurityError);
		expect(failure[1]).toBe(err);
	});
});

describe("codec", () => {
	it("round-trips conforming values", () => {
		const ws = webStorage(() => createStorage({ theme: "dark" }), themeCodec);

		const result = ws.getItem("theme");
		expect(result.isRight()).toBe(true);
		expect(result.value).toBe("dark");
	});

	it("rejects foreign values with InvalidValue", () => {
		const ws = webStorage(() => createStorage({ theme: "pink" }), themeCodec);

		const failure = failureOf(ws.getItem("theme"));
		expect(failure[0]).toBe(WebStorageError.InvalidValue);
		expect(failure[1]).toBe(undefined);
	});

	it("transforms values between the stored string and Value", () => {
		const numberCodec: WebStorageCodec<number> = {
			encode: (n) => right(String(n)),
			decode: (raw) => {
				const n = Number(raw);

				return Number.isNaN(n) ? left(undefined) : right(n);
			},
		};
		const ws = webStorage(() => createStorage({ count: "42", bad: "oops" }), numberCodec);

		expect(ws.getItem("count").value).toBe(42);

		const failure = failureOf(ws.getItem("bad"));
		expect(failure[0]).toBe(WebStorageError.InvalidValue);
		expect(failure[1]).toBe(undefined);

		expect(ws.setItem("n", 7).isRight()).toBe(true);
		expect(ws.getItem("n").value).toBe(7);
	});

	it("encoder failures surface as InvalidValue on setItem", () => {
		const badEncode: WebStorageCodec<string> = {
			encode: () => left(undefined),
			decode: (raw) => right(raw),
		};
		const ws = webStorage(() => createStorage(), badEncode);

		const failure = failureOf(ws.setItem("k", "v"));
		expect(failure[0]).toBe(WebStorageError.InvalidValue);
		expect(failure[1]).toBe(undefined);
	});

	it("missing keys bypass decode — null is not a codec input", () => {
		const decode = vi.fn((raw: string) => right(raw));
		const spyCodec: WebStorageCodec<string> = { encode: (v) => right(v), decode };
		const ws = webStorage(() => createStorage(), spyCodec);

		expect(ws.getItem("missing").value).toBe(null);
		expect(decode).not.toHaveBeenCalled();

		ws.setItem("k", "v");
		expect(ws.getItem("k").value).toBe("v");
		expect(decode).toHaveBeenCalledTimes(1);
	});

	it("storage errors are not swallowed by the codec layer", () => {
		const err = new DOMException("denied", "SecurityError");
		const ws = webStorage(() => ({
			...createStorage(),
			getItem: (): string | null => {
				throw err;
			},
		}), themeCodec);

		const failure = failureOf(ws.getItem("k"));
		expect(failure[0]).toBe(WebStorageError.SecurityError);
		expect(failure[1]).toBe(err);
	});
});
