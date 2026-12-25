-- One line per database object the project owns, in a stable order, so that two
-- databases can be compared whatever the order their objects were created in.
with app_schemas as (
    select oid, nspname from pg_namespace where nspname in ('public', 'api_guard')
), grants as (
    -- one line per grantee, whatever the order of the access list
    select c.oid as object_id, a.grantee, string_agg(a.privilege_type, ',' order by a.privilege_type) as privileges
    from (
        select oid, coalesce(relacl, acldefault(case when relkind = 'S' then 's'::"char" else 'r'::"char" end, relowner)) as acl from pg_class
        union all
        select oid, coalesce(proacl, acldefault('f', proowner)) from pg_proc
        union all
        select oid, coalesce(nspacl, acldefault('n', nspowner)) from pg_namespace
    ) c, lateral aclexplode(c.acl) a
    group by c.oid, a.grantee
)
select line from (
    select format('schema %s', nspname) as line from app_schemas
    union all
    select format('relation %s.%s kind=%s rls=%s options=%s', s.nspname, c.relname, c.relkind, c.relrowsecurity, c.reloptions)
    from pg_class c join app_schemas s on s.oid = c.relnamespace where c.relkind in ('r', 'v', 'm', 'S', 'p')
    union all
    select format('column %s.%s.%s %s notnull=%s identity=%s generated=%s default=%s', s.nspname, c.relname, a.attname,
        format_type(a.atttypid, a.atttypmod), a.attnotnull, a.attidentity, a.attgenerated, pg_get_expr(d.adbin, d.adrelid))
    from pg_attribute a
        join pg_class c on c.oid = a.attrelid and c.relkind in ('r', 'p')
        join app_schemas s on s.oid = c.relnamespace
        left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
    where a.attnum > 0 and not a.attisdropped
    union all
    select format('view %s.%s %s', s.nspname, c.relname, pg_get_viewdef(c.oid))
    from pg_class c join app_schemas s on s.oid = c.relnamespace where c.relkind in ('v', 'm')
    union all
    select format('constraint %s.%s.%s %s', s.nspname, c.relname, k.conname, pg_get_constraintdef(k.oid))
    from pg_constraint k join pg_class c on c.oid = k.conrelid join app_schemas s on s.oid = c.relnamespace
    union all
    select format('index %s', pg_get_indexdef(i.indexrelid))
    from pg_index i join pg_class c on c.oid = i.indrelid join app_schemas s on s.oid = c.relnamespace
    union all
    select format('function %s', pg_get_functiondef(p.oid))
    from pg_proc p join app_schemas s on s.oid = p.pronamespace where p.prokind in ('f', 'p')
    union all
    select format('trigger %s', pg_get_triggerdef(t.oid))
    from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace
        join pg_proc p on p.oid = t.tgfoid join app_schemas s on s.oid = p.pronamespace
    where not t.tgisinternal
    union all
    select format('policy %s.%s "%s" %s %s roles=%s using=%s check=%s', p.schemaname, p.tablename, p.policyname, p.permissive,
        p.cmd, p.roles, p.qual, p.with_check)
    from pg_policies p where p.schemaname in ('public', 'api_guard', 'storage')
    union all
    select format('grant %s.%s to %s: %s', s.nspname, c.relname, coalesce(r.rolname, 'public'), g.privileges)
    from grants g join pg_class c on c.oid = g.object_id and c.relkind in ('r', 'v', 'm', 'S', 'p')
        join app_schemas s on s.oid = c.relnamespace left join pg_roles r on r.oid = g.grantee
    union all
    select format('grant %s.%s(%s) to %s: %s', s.nspname, p.proname, pg_get_function_identity_arguments(p.oid),
        coalesce(r.rolname, 'public'), g.privileges)
    from grants g join pg_proc p on p.oid = g.object_id join app_schemas s on s.oid = p.pronamespace
        left join pg_roles r on r.oid = g.grantee
    union all
    select format('grant schema %s to %s: %s', s.nspname, coalesce(r.rolname, 'public'), g.privileges)
    from grants g join app_schemas s on s.oid = g.object_id left join pg_roles r on r.oid = g.grantee
    union all
    select format('default privileges %s %s: %s', coalesce(n.nspname, '-'), d.defaclobjtype, d.defaclacl::text)
    from pg_default_acl d left join pg_namespace n on n.oid = d.defaclnamespace
    where n.nspname in ('public', 'api_guard') and d.defaclrole = 'postgres'::regrole
    union all
    select format('role setting %s: %s', r.rolname, array_to_string(s.setconfig, ','))
    from pg_db_role_setting s join pg_roles r on r.oid = s.setrole
    where r.rolname in ('authenticator', 'anon', 'authenticated', 'mcp_authenticator') and s.setconfig::text like '%pgrst%'
) lines
order by line collate "C";
