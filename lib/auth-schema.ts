import { pgTable, text, timestamp, boolean } from 'drizzle-orm/pg-core'
const time = (key: string) => timestamp(key, { withTimezone: true })
const common = () => ({
  id: text('id').primaryKey(),
  createdAt: time('created_at').notNull(),
  updatedAt: time('updated_at').notNull(),
})
export const user = pgTable('auth_user', {
  ...common(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').notNull(),
  image: text('image'),
})
const userId = () =>
  text('user_id')
    .notNull()
    .references(() => user.id)
export const session = pgTable('auth_session', {
  ...common(),
  userId: userId(),
  token: text('token').notNull().unique(),
  expiresAt: time('expires_at').notNull(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
})
export const account = pgTable('auth_account', {
  ...common(),
  userId: userId(),
  accountId: text('account_id').notNull(),
  providerId: text('provider_id').notNull(),
  password: text('password'),
  accessToken: text('access_token'),
  refreshToken: text('refresh_token'),
  idToken: text('id_token'),
  scope: text('scope'),
  accessTokenExpiresAt: time('access_token_expires_at'),
  refreshTokenExpiresAt: time('refresh_token_expires_at'),
})
export const verification = pgTable('auth_verification', {
  ...common(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: time('expires_at').notNull(),
})
