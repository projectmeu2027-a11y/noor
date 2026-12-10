CREATE OR REPLACE FUNCTION public.finish_quiz_attempt_once(_attempt_id uuid, _child_id uuid, _score integer, _max_score integer)
RETURNS jsonb LANGUAGE plpgsql SET search_path = public AS $$
DECLARE attempt public.quiz_attempts%rowtype; target_lesson uuid; percentage integer; earned integer;
BEGIN
  SELECT * INTO attempt FROM public.quiz_attempts WHERE id = _attempt_id AND child_id = _child_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Attempt not found'; END IF;
  IF attempt.completed_at IS NOT NULL THEN RETURN jsonb_build_object('accepted', false, 'score', attempt.score, 'maxScore', attempt.max_score); END IF;
  IF _max_score < 1 OR _score < 0 OR _score > _max_score THEN RAISE EXCEPTION 'Invalid score'; END IF;
  SELECT lesson_id INTO target_lesson FROM public.quizzes WHERE id = attempt.quiz_id AND is_published;
  IF target_lesson IS NULL THEN RAISE EXCEPTION 'Quiz unavailable'; END IF;
  percentage := floor(_score::numeric * 100 / _max_score);
  earned := CASE WHEN percentage >= 100 THEN 3 WHEN percentage >= 90 THEN 2 WHEN percentage >= 80 THEN 1 ELSE 0 END;
  UPDATE public.quiz_attempts SET score = _score, max_score = _max_score, completed_at = now() WHERE id = _attempt_id;
  INSERT INTO public.user_progress(child_id,lesson_id,status,progress,stars)
  VALUES (_child_id,target_lesson,CASE WHEN percentage >= 80 THEN 'completed'::public.learning_progress_status ELSE 'in_progress'::public.learning_progress_status END,CASE WHEN percentage >= 80 THEN 100 ELSE percentage END,earned)
  ON CONFLICT(child_id,lesson_id) DO UPDATE SET
    progress = greatest(user_progress.progress, excluded.progress),
    stars = greatest(user_progress.stars, excluded.stars),
    status = CASE WHEN user_progress.status = 'completed' OR excluded.status = 'completed' THEN 'completed'::public.learning_progress_status ELSE 'in_progress'::public.learning_progress_status END,
    updated_at = now();
  RETURN jsonb_build_object('accepted', true, 'score', _score, 'maxScore', _max_score);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.finish_quiz_attempt_once(uuid,uuid,integer,integer) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.finish_quiz_attempt_once(uuid,uuid,integer,integer) TO service_role;