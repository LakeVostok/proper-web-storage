import { EnumValue } from "enumbra";

import { isDomException } from "./isDomException";
import { WebStorageError } from "./WebStorageError";


export const classifyError = (e: unknown): EnumValue<WebStorageError> => {
	if (isDomException(e)) {
		if (e.name === "QuotaExceededError") {
			return WebStorageError.QuotaExceededError;
		}

		if (e.name === "SecurityError") {
			return WebStorageError.SecurityError;
		}
	}

	return WebStorageError.Unknown;
}
