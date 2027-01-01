# The copy of supabase-js

`supabase-lib.js` is `@supabase/supabase-js` 2.120.1 bundled into one file. The site used to load it from
esm.sh, which served whatever the newest 2.x was, so a hacked release would have reached every rider's
sign-in at once. To update, pick a release that is at least two weeks old and run, outside the repo:

    npm i --ignore-scripts @supabase/supabase-js@VERSION esbuild && npm audit signatures
    echo "export { createClient } from '@supabase/supabase-js';" > in.js
    npx esbuild in.js --bundle --format=esm --minify --platform=browser --target=es2020 --outfile=supabase-lib.js

Then raise `?v=` on its import in auth.js, and on every page's import of auth.js.
