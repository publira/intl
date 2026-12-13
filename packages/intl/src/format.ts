import { MessageFormat, MessageResolutionError } from "messageformat";

/** Values available to MessageFormat 2 variable references. */
export type MessageValues = Record<string, bigint | number | string>;

const FORMAT_OPTIONS = { bidiIsolation: "none" } as const;

// Reuse parsed formatters and bound the cache for caller-supplied source.
const MAX_FORMATTERS = 1024;
const formatters = new Map<string, MessageFormat>();

export const formatterFor = (locale: string, source: string): MessageFormat => {
  // The same source formats differently in another locale, so the key carries
  // both. A BCP 47 tag holds only letters, digits and hyphens, so the first
  // space ends it whatever the source contains.
  const key = `${locale} ${source}`;
  const cached = formatters.get(key);

  if (cached) {
    return cached;
  }

  const formatter = new MessageFormat(locale, source, FORMAT_OPTIONS);

  if (formatters.size >= MAX_FORMATTERS) {
    formatters.clear();
  }

  formatters.set(key, formatter);

  return formatter;
};

const reportFormatError = (cause: unknown) => {
  if (
    cause instanceof MessageResolutionError &&
    cause.type === "unresolved-variable"
  ) {
    return;
  }

  console.warn(cause);
};

/** Format MF2 source in a BCP 47 locale. An unresolved variable renders as `{$name}`. */
export const formatMessageSource = (
  source: string,
  locale: string,
  values?: MessageValues
): string => formatterFor(locale, source).format(values, reportFormatError);

export const formatMessageParts = (
  source: string,
  locale: string,
  values?: MessageValues
) => formatterFor(locale, source).formatToParts(values, reportFormatError);

export const isProduction = (): boolean => {
  // Browser bundlers can substitute the environment value without a process global.
  try {
    return process.env.NODE_ENV === "production";
  } catch {
    return false;
  }
};

/** Format a source string in an explicit BCP 47 locale. */
export const formatMessage = (
  source: string,
  locale: string,
  values?: MessageValues
): string => {
  try {
    return formatMessageSource(source, locale, values);
  } catch (error) {
    if (isProduction()) {
      return source;
    }

    throw error;
  }
};
