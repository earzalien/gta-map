import { connection } from 'next/server'

/**
 * Sonde de disponibilité, pour Stats / uptime / le watchdog.
 * Volontairement minimale : aucun détail interne.
 */
export async function GET() {
  await connection()

  return Response.json(
    {
      status: 'ok',
      app: 'gta-map',
      uptime: Math.round(process.uptime()),
      time: new Date().toISOString(),
    },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
