CREATE OR REPLACE FUNCTION public.finish_quiz_attempt_once(_attempt_id uuid, _child_id uuid, _score integer, _max_score integer)
RETURNS jsonb LANGUAGE plpgsql SET search_path = public AS $$
DECLARE attempt public.quiz_attempts%rowtype;
BEGIN
  SELECT * INTO attempt FROM public.quiz_attempts WHERE id = _attempt_id AND child_id = _child_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Attempt not found'; END IF;
  IF attempt.completed_at IS NOT NULL THEN
    RETURN jsonb_build_object('accepted', false, 'score', attempt.score, 'maxScore', attempt.max_score);
  END IF;
  IF _max_score < 1 OR _score < 0 OR _score > _max_score THEN RAISE EXCEPTION 'Invalid score'; END IF;
  UPDATE public.quiz_attempts SET score = _score, max_score = _max_score, completed_at = now() WHERE id = _attempt_id;
  RETURN jsonb_build_object('accepted', true, 'score', _score, 'maxScore', _max_score);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.finish_quiz_attempt_once(uuid,uuid,integer,integer) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finish_quiz_attempt_once(uuid,uuid,integer,integer) TO service_role;