import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
serve(async (req)=>{
  // Handle OPTIONS request for CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', {
      headers: corsHeaders
    });
  }
  try {
    // Create a Supabase client with the user's authorization header
    const supabase = createClient(Deno.env.get("SUPABASE_URL"), Deno.env.get("SUPABASE_ANON_KEY"), {
      global: {
        headers: {
          Authorization: req.headers.get("Authorization")
        }
      }
    });
    // Get the user from the session
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      console.error('User not found:', userError);
      return new Response(JSON.stringify({
        error: "Unauthorized"
      }), {
        status: 401,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json"
        }
      });
    }
    // Fetch the profile from the 'profiles' table
    const { data: profile, error: profileError } = await supabase.from('profiles').select('*').eq('id', user.id).single();
    // If there's an error fetching the profile, return it
    if (profileError) {
      console.error('Error fetching profile:', profileError);
      // Supabase returns a "PGRST116" error if no rows are found, which is expected
      // if a user has just signed up but hasn't had a profile created yet.
      if (profileError.code === 'PGRST116') {
        return new Response(JSON.stringify({
          profile: null
        }), {
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json"
          },
          status: 200
        });
      }
      throw profileError;
    }
    // Return the profile data
    return new Response(JSON.stringify({
      profile
    }), {
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json"
      },
      status: 200
    });
  } catch (e) {
    console.error('Unexpected error:', e);
    return new Response(JSON.stringify({
      error: String(e?.message ?? e)
    }), {
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json"
      },
      status: 500
    });
  }
});
