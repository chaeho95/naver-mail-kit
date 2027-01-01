import { BufferTransport, CLOUD_EVENT_TYPE_V2BETA, QueueClient } from '@vercel/queue';

const topic = 'nmail-sort-v1';
const ttl = 7 * 86400;
const shape = /^[A-Za-z0-9_-]{43}\.(?:0|[1-9]\d{0,7})\.[A-Za-z0-9_-]{43}$/u;

// Only the signed opaque ticket leaves the application. Mail and credentials
// stay out of the queue, trace attributes and SDK debug output.
export function sortQueue(
  env,
  client = new QueueClient({
    region: 'icn1',
    transport: new BufferTransport(),
    telemetry: { isEnabled: false },
  }),
) {
  const enabled =
    env.VERCEL_ENV === 'production' && !['1', 'true'].includes(env.VERCEL_QUEUE_DEBUG);
  async function publish(ticket, delaySeconds) {
    if (
      typeof ticket !== 'string' ||
      !shape.test(ticket) ||
      !Number.isInteger(delaySeconds) ||
      delaySeconds < 0 ||
      delaySeconds > 300
    )
      throw new Error('Invalid sort ticket');
    // Broker deduplication could swallow a wake-up for an interrupted step.
    // runTicket verifies the signature and checks progress inside the vault.
    try {
      await client.send(topic, Buffer.from(ticket), { delaySeconds, retentionSeconds: ttl });
    } catch {
      throw new Error('Queue unavailable');
    }
  }
  const enqueue = enabled ? publish : undefined;
  function consumer(ctx, runTicket) {
    if (!ctx || !enqueue) return async () => new Response(null, { status: 503 });
    const handle = client.handleCallback(
      async (payload, metadata) => {
        if (metadata.topicName !== topic || !Buffer.isBuffer(payload) || payload.length > 96)
          return;
        const ticket = payload.toString('utf8');
        if (!shape.test(ticket)) return;
        try {
          await runTicket(ctx, ticket, enqueue);
        } catch {
          throw new Error('Sort interrupted');
        }
      },
      {
        visibilityTimeoutSeconds: 300,
        retry: (_, { deliveryCount }) => ({
          afterSeconds: [60, 120, 240][deliveryCount - 1] ?? 300,
        }),
      },
    );
    return async (request) => {
      const h = request.headers;
      if (
        request.method !== 'POST' ||
        h.get('ce-type') !== CLOUD_EVENT_TYPE_V2BETA ||
        h.get('ce-vqsqueuename') !== topic ||
        !h.get('ce-vqsmessageid') ||
        !h.get('ce-vqsconsumergroup')
      )
        return new Response(null, { status: 404 });
      return handle(request);
    };
  }
  return { enqueue, consumer };
}

export const { enqueue, consumer } = sortQueue(process.env);
