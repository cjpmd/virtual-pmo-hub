-- 3.3 Forecast parity: private.forecast_engine against services/forecast.ts on the cases in
-- supabase/tests/forecast-cases.json (written by scripts/forecast-parity.ts). Every field of the
-- result must match: numbers to 1e-9, everything else exactly. Rolled back.
-- Run from the repository root (the file is read with \copy, one case per line):
--   supabase/tests/local/run.sh migrate && supabase/tests/local/run.sh forecast
begin;

create temp table fp_raw (line text);
\copy fp_raw (line) from 'supabase/tests/forecast-cases.json' with (format csv, quote E'\x01', delimiter E'\x02')
create temp table fp_cases (c jsonb);
insert into fp_cases
select rtrim(btrim(line), ',')::jsonb from fp_raw where btrim(line) not in ('[', ']', '');

-- Leaf paths of a JSON value, with their values ('/a/b' => value).
create function pg_temp.fp_leaves(j jsonb)
returns table (path text, value jsonb) language sql immutable as $$
  with recursive walk(path, value) as (
    select '', j
    union all
    select w.path || '/' || e.key, e.value
    from walk w, jsonb_each(w.value) e
    where jsonb_typeof(w.value) = 'object'
  )
  select path, value from walk where jsonb_typeof(value) <> 'object'
$$;

do $$
declare
  r record;
  v_actual jsonb;
  v_bad text := '';
  v_count int := 0;
  v_fields int := 0;
  d record;
begin
  for r in select c from fp_cases loop
    v_actual := private.forecast_engine(r.c -> 'input', r.c ->> 'basis',
                                        (r.c ->> 'velocity')::float8, (r.c ->> 'scopeGrowth')::float8);
    for d in
      select coalesce(e.path, a.path) as path, e.value as expected, a.value as actual
      from pg_temp.fp_leaves(r.c -> 'expected') e
      full join pg_temp.fp_leaves(v_actual) a on a.path = e.path
    loop
      v_fields := v_fields + 1;
      if d.expected is null or d.actual is null then
        v_bad := v_bad || format(E'\n  %s %s: expected %s, database %s', r.c ->> 'id', d.path,
                                 coalesce(d.expected::text, '(missing)'), coalesce(d.actual::text, '(missing)'));
      elsif jsonb_typeof(d.expected) = 'number' and jsonb_typeof(d.actual) = 'number' then
        if abs((d.expected #>> '{}')::numeric - (d.actual #>> '{}')::numeric) > 1e-9 then
          v_bad := v_bad || format(E'\n  %s %s: expected %s, database %s', r.c ->> 'id', d.path, d.expected, d.actual);
        end if;
      elsif d.expected <> d.actual then
        v_bad := v_bad || format(E'\n  %s %s: expected %s, database %s', r.c ->> 'id', d.path, d.expected, d.actual);
      end if;
    end loop;
    v_count := v_count + 1;
  end loop;
  if v_count < 300 then
    raise exception 'SETUP: only % parity cases loaded', v_count;
  end if;
  if v_bad <> '' then
    raise exception 'FORECAST PARITY FAILED:%', left(v_bad, 4000);
  end if;
  raise notice 'forecast_parity: % cases, % fields, all equal', v_count, v_fields;
end $$;

rollback;
