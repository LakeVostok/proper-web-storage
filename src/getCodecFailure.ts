import { WebStorageError } from "./WebStorageError";

import { WebStorageFailure } from "./types";


export const getCodecFailure = (): WebStorageFailure => [WebStorageError.InvalidValue, undefined];
