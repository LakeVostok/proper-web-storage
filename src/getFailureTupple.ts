import { classifyError } from "./classifyError";

import { WebStorageFailure } from "./types";


export const getFailureTupple = (e: unknown): WebStorageFailure => [classifyError(e), e];
