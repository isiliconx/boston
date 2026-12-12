const R = 6_371_008.8;
const RAD = Math.PI / 180;
const X = R * RAD * Math.cos(42.36 * RAD);
const Y = R * RAD;
const SOURCE = 'MBTA V3 Vehicle Positions';
export const LIVE_ROUTES = ['Red', 'Orange', 'Blue', 'Green-B', 'Green-C', 'Green-D', 'Green-E', 'Mattapan'];
export const LIVE_REFRESH_MS = 15_000;
export const LIVE_MAX_AGE_SECONDS = 120;
const V3 = new URL('https://api-v3.mbta.com/vehicles');
V3.searchParams.set('filter[route]', LIVE_ROUTES.join(','));
V3.searchParams.set('include', 'trip,stop');

export function distanceMeters(a, b) {
  const h = Math.sin((b[1] - a[1]) * RAD / 2) ** 2 + Math.cos(a[1] * RAD) *
    Math.cos(b[1] * RAD) * Math.sin((b[0] - a[0]) * RAD / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(Math.min(1, h)));
}

const geometry = new WeakMap();
function segments(path) {
  if (geometry.has(path)) return geometry.get(path);
  let d = 0;
  const out = [];
  for (let i = 0; i + 1 < path.points.length; i++) {
    const a = path.points[i], b = path.points[i + 1];
    const length = distanceMeters(a, b);
    if (length < 1e-7) continue;
    const dx = (b[0] - a[0]) * X, dy = (b[1] - a[1]) * Y;
    const bearing = (Math.atan2(dx, dy) / RAD + 360) % 360;
    out.push({a, dx, dy, sq: dx * dx + dy * dy, d, length, bearing});
    d += length;
  }
  geometry.set(path, out);
  return out;
}

function headingError(a, b) {
  return Math.abs(((a - b + 540) % 360) - 180);
}

function snap(path, coords, bearing, s0, s1) {
  let best;
  for (const s of segments(path)) {
    const x = (coords[0] - s.a[0]) * X, y = (coords[1] - s.a[1]) * Y;
    const p0 = Math.max(0, (s0 - s.d) / s.length);
    const p1 = Math.min(1, (s1 - s.d) / s.length);
    if (p0 > p1) continue;
    const t = Math.max(p0, Math.min(p1, (x * s.dx + y * s.dy) / s.sq));
    const distance = Math.hypot(x - t * s.dx, y - t * s.dy);
    const score = distance + (Number.isFinite(bearing) ? headingError(s.bearing, bearing) * 0.15 : 0);
    if (!best || score < best.score) best = {d:s.d + t * s.length, distance, score};
  }
  return best;
}

const rel = (e, key) => e?.relationships?.[key]?.data?.id ?? null;
function matchingPath(network, entity, trip, stop, previous) {
  const a = entity.attributes;
  const route = rel(entity, 'route');
  const stopId = rel(entity, 'stop');
  const parentStopId = rel(stop, 'parent_station');
  const pattern = rel(trip, 'route_pattern');
  const paths = network.paths.filter(p => p.route === route && p.direction === a.direction_id);
  const candidates = [];
  for (const path of paths) {
    const exactPattern = pattern !== null && (path.patterns ?? [path.patternId ?? path.id]).includes(pattern);
    const sameDestination = trip?.attributes?.headsign === path.headsign;
    let idx = path.stops.findIndex(x => x.id === stopId);
    if (idx < 0 && parentStopId) idx = path.stops.findIndex(x => x.parentId === parentStopId);
    const stopMatch = path.stops[idx];
    let min = 0, max = path.length;
    if (stopMatch) {
      min = (path.stops[idx - 1]?.d ?? 0) - 60;
      max = (path.stops[idx + 1]?.d ?? path.length) + 70;
    }
    const result = snap(path, [a.longitude, a.latitude], a.bearing, min, max);
    // Positions far from the published path (e.g. at yards or on a diversion) don't
    // become trains in the simulator. Keep rejected counts visible to the caller.
    if (!result || result.distance > 180) continue;
    let score = result.score + (exactPattern ? -250 : 0) + (sameDestination ? -44 : 0) +
      (stopMatch ? -38 : stopId ? 36 : 0) + (path.primary === false ? 12 : 0);
    if (previous?.pathId === path.id && !exactPattern) score -= 22;
    if (stopMatch && a.current_status === 'STOPPED_AT') {
      score += Math.min(100, Math.abs(stopMatch.d - result.d) * 0.7);
      if (Math.abs(stopMatch.d - result.d) <= 80) result.d = stopMatch.d;
    }
    candidates.push({pathId:path.id, ...result, score, stationId: stopMatch?.parentId ?? null, stopId:stopMatch?.id ?? stopId});
  }
  candidates.sort((a,b)=>a.score-b.score);
  // An inbound Ashmont/Braintree train cannot be assigned to either branch simply
  // because both go to Alewife and the observed position is on the shared trunk.
  // Retain primary over an equivalent local pattern, but decline a genuine branch tie.
  const [best, second] = candidates;
  if (best && second && best.score + 2 > second.score && route === 'Red') return null;
  return best ?? null;
}

export function decodeFleet(network, payload, {now = Date.now() / 1000, previous = [], maxAge = LIVE_MAX_AGE_SECONDS} = {}) {
  if (!Array.isArray(payload?.data)) throw new Error('MBTA returned an invalid vehicle response');
  const included = new Map((Array.isArray(payload.included) ? payload.included : []).filter(e=>e?.id&&e.type).map(e => [e.type + '/' + e.id, e]));
  const history = new Map(previous.map(v => [v.id, v]));
  const vehicles = [], counts = {received:payload.data.length, stale:0, unmapped:0, invalid:0, nonRevenue:0};
  const seen = new Set();
  for (const entity of payload.data) {
    const a = entity?.attributes;
    if (!entity?.id || seen.has(entity.id) || !a) { counts.invalid++; continue; }
    seen.add(entity.id);
    if (a.revenue === 'NON_REVENUE') { counts.nonRevenue++; continue; }
    const updated = Date.parse(a.updated_at) / 1000;
    if (!Number.isFinite(updated) || !Number.isFinite(a.longitude) || !Number.isFinite(a.latitude) || updated > now + 30) {
      counts.invalid++;
      continue;
    }
    if (now - updated > maxAge) { counts.stale++; continue; }
    const previousVehicle = history.get(entity.id);
    const trip = included.get('trip/' + rel(entity, 'trip'));
    const stop = included.get('stop/' + rel(entity, 'stop'));
    const match = matchingPath(network, entity, trip, stop, previousVehicle);
    if (!match) { counts.unmapped++; continue; }
    let speed = Number.isFinite(a.speed) && a.speed >= 0 ? a.speed : null;
    let speedSource = speed === null ? 'unreported' : 'reported';
    if (a.current_status === 'STOPPED_AT') { speed = 0; speedSource = 'stop status'; }
    if (speed === null && previousVehicle?.pathId === match.pathId) {
      const dt = updated - previousVehicle.updated;
      const ds = match.d - previousVehicle.d;
      if (dt >= 4 && dt <= 45 && ds >= 0 && ds / dt <= 40) {
        speed = ds / dt;
        speedSource = 'estimated between reports';
      }
    }
    vehicles.push({
      id:entity.id, label:a.label ?? entity.id, pathId:match.pathId,
      d:match.d, speed, speedSource, status:a.current_status ?? null, updated,
      route:rel(entity,'route'), direction:a.direction_id, bearing:a.bearing ?? null, raw:[a.longitude,a.latitude],
      stopId:match.stopId, stationId:match.stationId, snapError:match.distance, tripId:rel(entity,'trip'),
      headsign:trip?.attributes?.headsign ?? null, carriages:(Array.isArray(a.carriages)?a.carriages:[]).map(c=>c?.label).filter(Boolean)
    });
  }
  return {vehicles,source:SOURCE,fetchedAt:now,counts};
}

export async function fetchFleet(network, {signal, previous = [], endpoint = V3.href, fetchImpl = globalThis.fetch} = {}) {
  const response = await fetchImpl(endpoint, {signal,cache:'no-store',headers:{Accept:'application/vnd.api+json'}});
  if (!response.ok) {
    const error = new Error(`MBTA vehicle request failed (HTTP ${response.status})`);
    error.status = response.status;
    const retry = parseInt(response.headers.get('retry-after') ?? '', 10);
    error.retryAfter = Number.isFinite(retry) ? retry : null;
    throw error;
  }
  return decodeFleet(network, await response.json(), {previous});
}

const localBoston = new Intl.DateTimeFormat('en-US', {timeZone:'America/New_York',year:'numeric',
  month:'2-digit',day:'2-digit',hourCycle:'h23',hour:'2-digit',minute:'2-digit',second:'2-digit'});

function serviceDateParts(unix) {
  const parts = Object.fromEntries(localBoston.formatToParts(new Date(unix * 1000)).map(p => [p.type,p.value]));
  const utc = Date.UTC(+parts.year, +parts.month-1, +parts.day);
  return {utc, secs:+parts.hour*3600 + +parts.minute*60 + +parts.second};
}

function serviceActive(s, day) {
  const date = new Date(day);
  const ymd = +(date.toISOString().slice(0,10).replaceAll('-',''));
  const weekday = (date.getUTCDay() + 6) % 7;
  return s.exceptions[String(ymd)] ?? (ymd >= s.start && ymd <= s.end && Boolean(s.days & (1 << weekday)));
}

// Schedule snapshots are deliberately non-live. GTFS HH>=24 remains on the
// previous service date. The archived feed stops matching after its end date.
export function scheduledFleet(network, timetable, unix = Date.now()/1000) {
  const {utc} = serviceDateParts(unix);
  const map = new Map(network.paths.map(p=>[p.id,p]));
  const vehicles = [];
  for (const day of [utc,utc-86_400_000,utc+86_400_000]) {
    // GTFS hours are measured from twelve elapsed hours before local noon.
    // Fall/spring clock-change mornings must not repeat/skip trips based on wall time alone.
    const middayReference=day/1000+43_200;
    const midnight=middayReference-serviceDateParts(middayReference).secs;
    const clock=unix-midnight;
    if (clock < -35) continue;
    for (let gi=0;gi<timetable.groups.length;gi++) {
      const group=timetable.groups[gi], path=map.get(group.pathId);
      if (!path || !serviceActive(timetable.services[group.serviceId], day)) continue;
      const tt = group.times;
      for (let i=0;i<group.departures.length;i++) {
        const start=group.departures[i], t = clock-start;
        if (t < tt[0]-35 || t > tt[tt.length-2]+35) continue;
        let p=0;
        while (p+1<path.stops.length && t >= tt[2*(p+1)]) p++;
        const a=path.stops[p], b=path.stops[p+1];
        const stop = !b || t <= tt[2*p+1];
        let d=a.d, speed=0;
        if (!stop) {
          const delta=tt[2*p+2]-tt[2*p+1], x = Math.min(1, Math.max(0,(t-tt[2*p+1])/Math.max(1,delta)));
          // Smooth surrogate, not a persisted vehicle trajectory or run log.
          const f = x*x*(3-2*x);
          d += (b.d-a.d)*f;
          speed = (b.d-a.d) * 6 * x * (1-x) / Math.max(1,delta);
        }
        vehicles.push({id:`schedule-${day}-${gi}-${i}`,label:`Scheduled ${path.route}`,pathId:path.id,d,speed,
          status:stop?'STOPPED_AT':'IN_TRANSIT_TO',updated:null,route:path.route,direction:path.direction,
          stationId:stop?a.parentId:b.parentId,stopId:stop?a.id:b.id,tripId:null,headsign:path.headsign,isScheduled:true});
      }
    }
  }
  return {vehicles,source:'MBTA GTFS schedule (simulation)',fetchedAt:unix,isScheduled:true};
}

const ALERTS = new URL('https://api-v3.mbta.com/alerts');
ALERTS.searchParams.set('filter[route]',LIVE_ROUTES.join(','));
ALERTS.searchParams.set('filter[activity]','BOARD,EXIT,RIDE');

export function decodeServiceAlerts(payload,{now=Date.now()/1000}={}) {
  const {data}=payload ?? {};
  if (!Array.isArray(data)) throw new Error('MBTA returned an invalid alert response');
  return data.flatMap(entity=>{
    const {id,attributes:a}=entity ?? {};
    if (!id || !a || typeof a.header!=='string' || !['STOP_CLOSURE','STATION_CLOSURE','SUSPENSION','DELAY','SHUTTLE','DETOUR','SERVICE_CHANGE','MODIFIED_SERVICE'].includes(a.effect)) return [];
    const periods=(Array.isArray(a.active_period)?a.active_period:[]).filter(Boolean).map(x=>[
      x.start === null ? -Infinity : Date.parse(x.start)/1000,
      x.end === null ? Infinity : Date.parse(x.end)/1000
    ]).filter(([a,b])=>!Number.isNaN(a)&&!Number.isNaN(b));
    const phase=periods.some(([x,y])=>x<=now&&now<y)?'current':periods.some(([x])=>x>now)?'upcoming':'other';
    const entities=(Array.isArray(a.informed_entity)?a.informed_entity:[]).filter(e=>e && (!e.route || LIVE_ROUTES.includes(e.route)))
      .map(e=>({route:e.route ?? null,stop:e.stop ?? null,direction:e.direction_id===0||e.direction_id===1?e.direction_id:null}));
    const routes=[...new Set(entities.map(e=>e.route).filter(Boolean))];
    const stops=[...new Set(entities.map(e=>e.stop).filter(Boolean))];
    return [{id,effect:a.effect,headline:a.header.trim().slice(0,640),severity:Number.isFinite(a.severity)?a.severity:0,phase,
      url:`https://api-v3.mbta.com/alerts/${encodeURIComponent(id)}`,entities,routes,stops,
      periods:periods.map(([start,end])=>[Number.isFinite(start)?start:null,Number.isFinite(end)?end:null])}];
  }).filter(a=>a.phase!=='other').sort((a,b)=>Number(b.phase==='current')-Number(a.phase==='current') || b.severity-a.severity);
}

export async function fetchServiceAlerts({signal,fetchImpl=globalThis.fetch} = {}) {
  const response=await fetchImpl(ALERTS.href,{signal,cache:'no-store',headers:{Accept:'application/vnd.api+json'}});
  if (!response.ok) throw new Error(`MBTA alerts request failed (HTTP ${response.status})`);
  return decodeServiceAlerts(await response.json());
}
