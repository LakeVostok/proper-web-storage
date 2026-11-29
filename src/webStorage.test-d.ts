import { expectTypeOf, it } from "vitest";

import { webStorage } from "./webStorage";

import type { WebStorage, WebStorageCodec } from "./types";


const storage = {} as Storage;
declare const numberCodec: WebStorageCodec<number>;

it("infers Value from the codec and rejects an explicit Value without one", () => {
	expectTypeOf(webStorage(() => storage)).toEqualTypeOf<WebStorage<string>>();

	expectTypeOf(webStorage(() => storage, numberCodec)).toEqualTypeOf<WebStorage<number>>();

	// @ts-expect-error an explicit Value without a codec is rejected
	webStorage<number>(() => storage);
});
