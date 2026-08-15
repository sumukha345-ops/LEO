import { createClient } from '@supabase/supabase-js';

const metaEnv = (import.meta as any).env || {};
const supabaseUrl = metaEnv.VITE_SUPABASE_URL || 'https://cqzclytebeqpdyytsaxy.supabase.co';
const supabaseAnonKey = metaEnv.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNxemNseXRlYmVxcGR5eXRzYXh5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY3OTM2MjAsImV4cCI6MjEwMjM2OTYyMH0.z3MfpjJZypdZyvi22oPEzlSDsYrduQeEoplIHMlo87k';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
