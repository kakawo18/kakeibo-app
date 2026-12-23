/** 前後の空白を除き、空なら undefined */
export const trimmedOrUndefined = (value: string | undefined): string | undefined => value?.trim() || undefined;
