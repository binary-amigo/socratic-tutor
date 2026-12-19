import { HttpError } from './errors.js'

const SCHEMA = `
  select pg_advisory_xact_lock(727001);
  create table if not exists users (
    id text primary key,
    email text not null,
    name text not null,
    created_at timestamptz not null default now()
  );
  create table if not exists courses (
    id uuid primary key,
    user_id text not null references users (id) on delete cascade,
    data jsonb not null,
    updated_at bigint not null
  );
  create index if not exists courses_by_user on courses (user_id, updated_at desc);
  create table if not exists usage (
    user_id text not null,
    day date not null,
    count integer not null,
    primary key (user_id, day)
  );
`
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
const MAX_COURSES = 200
const SITE = '*' // the usage row that counts everyone together
const TODAY = `(now() at time zone 'utc')::date`
const gone = () => new HttpError(404, 'That course doesn’t exist.')

/** Everything the hosted app keeps in Postgres. Takes a pg Pool, or anything with the same query(). */
export function createDatabase(pool, { setup = (sql) => pool.query(sql) } = {}) {
  let ready
  async function query(sql, params) {
    ready ??= setup(SCHEMA).catch((e) => {
      ready = null // try again on the next request
      throw e
    })
    await ready
    return (await pool.query(sql, params)).rows
  }

  const count = async (who, limit) =>
    (
      await query(
        `insert into usage values ($1, ${TODAY}, 1)
         on conflict (user_id, day) do update set count = usage.count + 1 where usage.count < $2
         returning count`,
        [who, limit],
      )
    ).length > 0
  const uncount = (who) => query(`update usage set count = count - 1 where user_id = $1 and day = ${TODAY} and count > 0`, [who])

  return {
    users: {
      get: async (id) => (await query('select id, email, name from users where id = $1', [id]))[0] ?? null,
      save: ({ id, email, name }) =>
        query('insert into users (id, email, name) values ($1, $2, $3) on conflict (id) do update set email = $2, name = $3', [id, email, name]),
      async remove(id) {
        await query(`delete from usage where user_id = $1 and day < ${TODAY}`, [id]) // today's count stays, so deleting can't reset the limit
        await query('delete from users where id = $1', [id])
      },
    },

    /** The same interface as store.js, seeing only one user's courses. */
    courses: (userId) => ({
      list: async () =>
        (await query('select data from courses where user_id = $1 order by updated_at desc limit $2', [userId, MAX_COURSES])).map((r) => r.data),
      async get(id) {
        if (!UUID.test(id)) throw gone()
        const [row] = await query('select data from courses where id = $1 and user_id = $2', [id, userId])
        if (!row) throw gone()
        return row.data
      },
      async save(course) {
        const before = course.updatedAt
        course.updatedAt = Math.max(Date.now(), (before ?? 0) + 1)
        const data = JSON.stringify(course)
        if (before == null) {
          const added = await query(
            `insert into courses (id, user_id, data, updated_at) select $1::uuid, $2::text, $3::jsonb, $4::bigint
             where (select count(*) from courses where user_id = $2) < $5 returning id`,
            [course.id, userId, data, course.updatedAt, MAX_COURSES],
          )
          if (!added.length) throw new HttpError(409, 'You’ve reached the limit on saved courses. Delete one first.')
        } else {
          const changed = await query(
            'update courses set data = $3::jsonb, updated_at = $4 where id = $1 and user_id = $2 and updated_at = $5 returning id',
            [course.id, userId, data, course.updatedAt, before],
          )
          if (!changed.length) throw new HttpError(409, 'This course changed in another tab. Go back and open it again.')
        }
        return course
      },
      async remove(id) {
        if (!UUID.test(id)) throw gone()
        await query('delete from courses where id = $1 and user_id = $2', [id, userId])
      },
    }),

    /** Daily caps on Claude requests: one per person and one for the whole site. Days are UTC. */
    limits: ({ daily, site }) => ({
      daily,
      used: async (userId) => (await query(`select count from usage where user_id = $1 and day = ${TODAY}`, [userId]))[0]?.count ?? 0,
      async spend(userId) {
        if (!(await count(userId, daily))) throw new HttpError(429, `That’s your ${daily} free questions for today. You get more at midnight UTC, or add your own API key in the account menu to keep going.`)
        if (!(await count(SITE, site))) {
          await uncount(userId)
          throw new HttpError(429, 'The free questions are used up for today. They come back at midnight UTC, or add your own API key in the account menu to keep going.')
        }
      },
      giveBack: uncount, // the site's count stays, since a failed request may still have cost something
    }),
  }
}
