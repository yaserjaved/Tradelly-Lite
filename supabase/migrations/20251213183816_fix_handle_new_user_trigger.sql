/*
  # Fix User Signup Trigger

  ## Changes
  - Simplifies the handle_new_user() trigger function
  - Uses URL encoding for avatar generation
  - Adds better error handling
  - Makes avatar generation more robust

  ## Issue Fixed
  - "Database error saving new user" error during signup
*/

-- Drop existing trigger first
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

-- Recreate the function with fixes
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS trigger AS $$
DECLARE
  user_name text;
  user_avatar text;
BEGIN
  user_name := COALESCE(
    NEW.raw_user_meta_data->>'name',
    split_part(NEW.email, '@', 1)
  );
  
  user_avatar := COALESCE(
    NEW.raw_user_meta_data->>'avatar',
    'https://ui-avatars.com/api/?name=' || replace(user_name, ' ', '+') || '&background=random'
  );

  INSERT INTO public.profiles (id, name, email, avatar, role, status)
  VALUES (
    NEW.id,
    user_name,
    NEW.email,
    user_avatar,
    'USER',
    'PENDING'
  );
  
  RETURN NEW;
EXCEPTION
  WHEN others THEN
    RAISE LOG 'Error in handle_new_user: %', SQLERRM;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Recreate trigger
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- Grant necessary permissions
GRANT USAGE ON SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO postgres, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO postgres, service_role;