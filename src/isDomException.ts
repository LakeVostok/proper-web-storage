export const isDomException = (e: unknown): e is DOMException => {
	if (e instanceof DOMException) {
		return true;
	}

	if (typeof e !== "object" || e === null) {
		return false;
	}

	return typeof (e as { name?: unknown }).name === "string";
}
