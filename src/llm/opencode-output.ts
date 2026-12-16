// `opencode run --format json` prints one JSON event per line: step_start,
// text, tool_use, step_finish, error. Only `text` parts are model output.
interface OpenCodeEvent {
  type?: string;
  part?: { text?: unknown };
  error?: { data?: { message?: string }; message?: string; name?: string };
}

function parseEvent(line: string): OpenCodeEvent | null {
  try {
    const event: unknown = JSON.parse(line);
    if (event && typeof event === 'object' && typeof (event as OpenCodeEvent).type === 'string') {
      return event as OpenCodeEvent;
    }
  } catch {
    // Not an event: plain-text output or a partial line.
  }
  return null;
}

function errorMessage(event: OpenCodeEvent): string {
  const error = event.error;
  const detail = error?.data?.message || error?.message || error?.name;
  return `OpenCode error: ${detail || 'Unknown model error'}`;
}

export function eventText(line: string): { text?: string; error?: string } {
  const event = parseEvent(line);
  if (!event) return {};
  if (event.type === 'error') return { error: errorMessage(event) };
  if (event.type === 'text' && typeof event.part?.text === 'string') {
    return { text: event.part.text };
  }
  return {};
}

/** The message of the first error event in the output, if there is one. */
export function findOpenCodeError(output: string): string | null {
  for (const line of output.split('\n')) {
    const { error } = eventText(line);
    if (error) return error;
  }
  return null;
}

/**
 * Joins the text events of a run into the model's reply. Output with no events
 * at all is taken as plain text, for OpenCode versions that ignore --format.
 */
export function parseOpenCodeOutput(output: string): string {
  const text: string[] = [];
  let hasEvents = false;
  for (const line of output.split('\n')) {
    if (!parseEvent(line)) continue;
    hasEvents = true;
    const event = eventText(line);
    if (event.error) throw new Error(event.error);
    if (event.text !== undefined) text.push(event.text);
  }
  const result = (hasEvents ? text.join('') : output).trim();
  if (!result) throw new Error('OpenCode returned no text');
  return result;
}
