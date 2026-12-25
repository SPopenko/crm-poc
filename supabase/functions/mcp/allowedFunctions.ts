// The only functions SQL written by a model may call. Anything else is refused,
// including functions that run SQL held in a string, change settings, sleep,
// take locks or generate rows. Add a function here only if it does none of that.
export const ALLOWED_FUNCTIONS: ReadonlySet<string> = new Set(
  `
  count sum avg min max array_agg string_agg json_agg jsonb_agg
  json_object_agg jsonb_object_agg bool_and bool_or every percentile_cont
  percentile_disc mode stddev variance
  row_number rank dense_rank percent_rank cume_dist ntile lag lead first_value
  last_value nth_value
  coalesce nullif greatest least abs ceil ceiling floor round trunc mod power
  sqrt sign
  lower upper initcap length char_length octet_length trim ltrim rtrim btrim
  substr substring position strpos overlay left right replace split_part concat
  concat_ws starts_with reverse translate md5 regexp_replace regexp_match
  regexp_matches regexp_split_to_array regexp_split_to_table string_to_array
  array_to_string
  to_char to_number to_date to_timestamp now date date_trunc date_part extract
  age make_date make_interval justify_days
  array_length cardinality unnest array_position array_remove array_append
  array_cat
  to_json to_jsonb row_to_json json_build_object jsonb_build_object
  json_build_array jsonb_build_array json_array_elements jsonb_array_elements
  json_array_elements_text jsonb_array_elements_text json_array_length
  jsonb_array_length jsonb_each jsonb_each_text jsonb_object_keys
  jsonb_extract_path_text jsonb_path_exists jsonb_path_query jsonb_set
  jsonb_strip_nulls
  to_tsvector to_tsquery plainto_tsquery websearch_to_tsquery ts_rank
  uid role email jwt current_sales_id is_admin can_work_vacancy
  can_work_application
  varchar char character varying numeric decimal timestamp timestamptz time
  interval bit float
  `
    .trim()
    .split(/\s+/),
);

// SQL words that can be followed by "(" without being a function call.
export const KEYWORDS_BEFORE_PAREN: ReadonlySet<string> = new Set(
  `
  all and any array as between by case cast conflict distinct else except
  exists filter from group having ilike in intersect into is join lateral like
  limit materialized not offset on operator or order over partition returning
  row select set similar some then union using values when where window with
  within
  `
    .trim()
    .split(/\s+/),
);
