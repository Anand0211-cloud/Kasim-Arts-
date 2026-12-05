import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { createClient } from '@supabase/supabase-js';

const { Client } = pg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function parseConnectionUri(uri) {
    // Parse manually so special characters like ! or [] in password never break URL parsing
    const match = uri.match(/^postgres(?:ql)?:\/\/([^:]+):(.+)@([^:/]+):(\d+)\/([^?]+)(?:\?(.*))?$/);
    if (!match) {
        throw new Error('Invalid DATABASE_URL format in .env');
    }
    const [, user, rawPassword, host, port, database] = match;
    return {
        user: decodeURIComponent(user),
        password: rawPassword,
        host,
        port: Number(port),
        database,
        ssl: { rejectUnauthorized: false }
    };
}

async function connectWithFallback(databaseUrl) {
    const baseConfig = parseConnectionUri(databaseUrl);

    const tryConnect = async (password) => {
        const client = new Client({ ...baseConfig, password });
        await client.connect();
        return client;
    };

    try {
        const client = await tryConnect(baseConfig.password);
        return { client, strippedBrackets: false };
    } catch (err) {
        // Handle case where password in .env was left wrapped in [password] brackets from template
        if (baseConfig.password.startsWith('[') && baseConfig.password.endsWith(']')) {
            const unbracketed = baseConfig.password.slice(1, -1);
            const client = await tryConnect(unbracketed);
            return { client, strippedBrackets: true };
        }
        throw err;
    }
}

async function main() {
    const databaseUrl = process.env.DATABASE_URL;
    const adminUsername = (process.env.ADMIN_USERNAME || '').trim();
    const adminPassword = process.env.ADMIN_PASSWORD || '';
    const supabaseUrl = process.env.VITE_SUPABASE_URL;
    const supabasePublishableKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;

    if (!databaseUrl) {
        throw new Error('DATABASE_URL is missing in .env');
    }
    if (!adminUsername || !adminPassword) {
        throw new Error('ADMIN_USERNAME and ADMIN_PASSWORD must be set in .env');
    }

    const adminEmail = adminUsername.includes('@')
        ? adminUsername.toLowerCase()
        : `${adminUsername.toLowerCase()}@admin.kasimarts.com`;

    console.log('1. Connecting to Kasim Arts Supabase Postgres database...');
    const { client, strippedBrackets } = await connectWithFallback(databaseUrl);
    if (strippedBrackets) {
        console.log('   Connected (note: outer [] brackets around password in DATABASE_URL were ignored).');
    } else {
        console.log('   Connected successfully.');
    }

    try {
        // Run all schema migration SQL files in chronological order
        const migrationsDir = path.join(rootDir, 'supabase', 'migrations');
        const migrationFiles = fs
            .readdirSync(migrationsDir)
            .filter((f) => f.endsWith('.sql'))
            .sort();

        console.log(`2. Applying ${migrationFiles.length} SQL migration(s)...`);
        for (const file of migrationFiles) {
            const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
            await client.query(sql);
            console.log(`   Applied ${file}`);
        }

        // Locate pgcrypto schema
        const extRes = await client.query(`
            select n.nspname as schema_name
            from pg_extension e
            join pg_namespace n on n.oid = e.extnamespace
            where e.extname = 'pgcrypto'
        `);
        const cryptSchema = extRes.rows[0]?.schema_name || 'extensions';

        // Inspect nullable/default columns in auth.users so GoTrue never encounters NULL string scans
        const colsRes = await client.query(`
            select column_name
            from information_schema.columns
            where table_schema = 'auth' and table_name = 'users'
        `);
        const authUserCols = new Set(colsRes.rows.map((r) => r.column_name));

        console.log(`3. Syncing admin account (${adminUsername} -> ${adminEmail}) in Supabase Auth...`);
        const existingAdmin = await client.query(
            `select id, email from auth.users
             where lower(email) = lower($1)
                or (raw_app_meta_data ->> 'role') = 'admin'
             order by created_at asc
             limit 1`,
            [adminEmail]
        );

        let adminUserId;
        const appMeta = {
            provider: 'email',
            providers: ['email'],
            role: 'admin',
            username: adminUsername.toLowerCase()
        };

        if (existingAdmin.rows.length > 0) {
            adminUserId = existingAdmin.rows[0].id;
            await client.query(
                `update auth.users
                 set email = $1,
                     encrypted_password = ${cryptSchema}.crypt($2, ${cryptSchema}.gen_salt('bf')),
                     email_confirmed_at = coalesce(email_confirmed_at, now()),
                     raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || $3::jsonb,
                     updated_at = now()
                 where id = $4`,
                [adminEmail, adminPassword, JSON.stringify(appMeta), adminUserId]
            );

            // Sync identity row if present or insert if missing
            const idCheck = await client.query(
                `select id from auth.identities where user_id = $1 and provider = 'email' limit 1`,
                [adminUserId]
            );
            const identityData = {
                sub: adminUserId,
                email: adminEmail,
                email_verified: true,
                phone_verified: false
            };
            if (idCheck.rows.length > 0) {
                await client.query(
                    `update auth.identities
                     set identity_data = $1::jsonb,
                         provider_id = $2,
                         updated_at = now()
                     where id = $3`,
                    [JSON.stringify(identityData), adminUserId, idCheck.rows[0].id]
                );
            } else {
                await client.query(
                    `insert into auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
                     values (gen_random_uuid(), $1::uuid, $2::jsonb, 'email', $3::text, now(), now(), now())`,
                    [adminUserId, JSON.stringify(identityData), String(adminUserId)]
                );
            }
            console.log('   Updated existing admin user in auth.users.');
        } else {
            // Build insert covering all string token columns GoTrue expects to be non-null ''
            const stringTokenDefaults = [
                'confirmation_token',
                'recovery_token',
                'email_change_token_new',
                'email_change',
                'email_change_token_current',
                'phone_change',
                'phone_change_token',
                'reauthentication_token'
            ].filter((c) => authUserCols.has(c));

            const extraColsSql = stringTokenDefaults.length ? `, ${stringTokenDefaults.join(', ')}` : '';
            const extraValsSql = stringTokenDefaults.length ? `, ${stringTokenDefaults.map(() => "''").join(', ')}` : '';

            const insertUser = await client.query(
                `insert into auth.users (
                    instance_id,
                    id,
                    aud,
                    role,
                    email,
                    encrypted_password,
                    email_confirmed_at,
                    raw_app_meta_data,
                    raw_user_meta_data,
                    is_sso_user,
                    created_at,
                    updated_at
                    ${extraColsSql}
                 )
                 values (
                    '00000000-0000-0000-0000-000000000000',
                    gen_random_uuid(),
                    'authenticated',
                    'authenticated',
                    $1,
                    ${cryptSchema}.crypt($2, ${cryptSchema}.gen_salt('bf')),
                    now(),
                    $3::jsonb,
                    '{}'::jsonb,
                    false,
                    now(),
                    now()
                    ${extraValsSql}
                 )
                 returning id`,
                [adminEmail, adminPassword, JSON.stringify(appMeta)]
            );
            adminUserId = insertUser.rows[0].id;

            const identityData = {
                sub: adminUserId,
                email: adminEmail,
                email_verified: true,
                phone_verified: false
            };

            await client.query(
                `insert into auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
                 values (gen_random_uuid(), $1::uuid, $2::jsonb, 'email', $3::text, now(), now(), now())`,
                [adminUserId, JSON.stringify(identityData), String(adminUserId)]
            );
            console.log('   Created new admin user in auth.users.');
        }

        // Reload PostgREST schema cache so new tables/grants are immediately visible
        await client.query(`notify pgrst, 'reload schema'`);

        // Summary of table counts
        const counts = await client.query(`
            select
              (select count(*) from public.contact_submissions) as contact_submissions,
              (select count(*) from public.blogs) as blogs,
              (select count(*) from public.blog_categories) as blog_categories,
              (select count(*) from public.faqs) as faqs,
              (select count(*) from public.instagram_posts) as instagram_posts,
              (select count(*) from public.visitor_logs) as visitor_logs
        `);
        console.log('4. Current table counts:', counts.rows[0]);
    } finally {
        await client.end();
    }

    // Verify Supabase Auth sign-in + RLS end-to-end
    if (supabaseUrl && supabasePublishableKey) {
        console.log('5. Verifying Supabase Auth login & RLS access...');
        const anonClient = createClient(supabaseUrl, supabasePublishableKey, {
            auth: { persistSession: false, autoRefreshToken: false }
        });

        // 5a. Confirm anon CANNOT read private tables
        const { data: anonInquiries } = await anonClient.from('contact_submissions').select('id').limit(1);
        const { data: anonVisitors } = await anonClient.from('visitor_logs').select('id').limit(1);
        const { data: anonBlogs, error: anonBlogsErr } = await anonClient.from('blogs').select('id, title');
        const { data: anonFaqs, error: anonFaqsErr } = await anonClient.from('faqs').select('id, question');
        const { data: anonInsta, error: anonInstaErr } = await anonClient
            .from('instagram_posts')
            .select('id, title, embed_url')
            .order('display_order', { ascending: true });

        console.log('   Anon read check:', {
            contact_submissions_hidden: !anonInquiries || anonInquiries.length === 0,
            visitor_logs_hidden: !anonVisitors || anonVisitors.length === 0,
            public_blogs_count: anonBlogs?.length ?? 0,
            public_faqs_count: anonFaqs?.length ?? 0,
            public_instagram_count: anonInsta?.length ?? 0,
            public_instagram_embeds: (anonInsta || []).map((r) => r.embed_url),
            errors: [anonBlogsErr?.message, anonFaqsErr?.message, anonInstaErr?.message].filter(Boolean)
        });

        // 5b. Confirm admin CAN sign in and read all tables
        const { data: authData, error: signInErr } = await anonClient.auth.signInWithPassword({
            email: adminEmail,
            password: adminPassword
        });

        if (signInErr) {
            throw new Error(`Admin sign-in verification failed: ${signInErr.message}`);
        }

        console.log('   Admin sign-in succeeded! JWT role:', authData.user?.app_metadata?.role);

        const [inquiriesRes, visitorsRes, blogsRes, faqsRes, instaRes] = await Promise.all([
            anonClient.from('contact_submissions').select('id', { count: 'exact', head: true }),
            anonClient.from('visitor_logs').select('id', { count: 'exact', head: true }),
            anonClient.from('blogs').select('id', { count: 'exact', head: true }),
            anonClient.from('faqs').select('id', { count: 'exact', head: true }),
            anonClient.from('instagram_posts').select('id', { count: 'exact', head: true })
        ]);

        console.log('   Admin RLS read verification:', {
            contact_submissions: inquiriesRes.error ? inquiriesRes.error.message : `OK (${inquiriesRes.count})`,
            visitor_logs: visitorsRes.error ? visitorsRes.error.message : `OK (${visitorsRes.count})`,
            blogs: blogsRes.error ? blogsRes.error.message : `OK (${blogsRes.count})`,
            faqs: faqsRes.error ? faqsRes.error.message : `OK (${faqsRes.count})`,
            instagram_posts: instaRes.error ? instaRes.error.message : `OK (${instaRes.count})`
        });

        await anonClient.auth.signOut();
    }

    console.log('Database setup complete!');
}

main().catch((err) => {
    console.error('Setup failed:', err.message);
    process.exit(1);
});
