-- Words used to follow the team number and the word list is public. Teams that have not played him yet draw again.
DELETE FROM game_state g WHERE g.game_id = 'rudolph-the-robot'
  AND NOT EXISTS (SELECT 1 FROM attempts a WHERE a.team_id = g.team_id AND a.game_id = g.game_id)
  AND NOT EXISTS (SELECT 1 FROM solves s WHERE s.team_id = g.team_id AND s.game_id = g.game_id);
