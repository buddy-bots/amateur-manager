-- Profilbild nur als eingebettetes Bild (data:image/…;base64), sonst wäre avatar_path ein XSS-Weg zu anderen Spielern
alter table public.profiles add constraint profiles_avatar_path_check
  check (avatar_path is null or (avatar_path ~ '^data:image/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+=*$' and char_length(avatar_path) <= 60000));
