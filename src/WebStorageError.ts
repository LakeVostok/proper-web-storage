import { Enum } from "enumbra"


export const WebStorageError = Enum([
	"Unknown",
	"QuotaExceededError",
	"SecurityError",
	"InvalidValue",
]);

export type WebStorageError = typeof WebStorageError;
