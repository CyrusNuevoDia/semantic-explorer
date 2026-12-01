# Justfile – handy task runner (https://just.systems)

set ignore-comments := true

# Rebuild the extension into apps/extension/dist on every change.
dev:
  mise exec -- bun run --filter '@open-semantic-zoom/extension' dev

build:
  mise exec -- bun run build

# Zip the built extension for upload to the Chrome Web Store.
package: build
  cd apps/extension && rm -f open-semantic-zoom.zip && cd dist && zip -qr ../open-semantic-zoom.zip .

fmt:
  mise exec -- bunx ultracite fix

typecheck:
  mise exec -- bun run typecheck

test *args:
  mise exec -- bun run test {{args}}

check: fmt
  mise exec -- bunx ultracite check
  mise exec -- bun run typecheck
  mise exec -- bun run test

# Browser tests against the built extension. Needs `just sign-in` once for the live-model tests.
e2e *args: build
  mise exec -- bun run --filter '@open-semantic-zoom/extension' e2e {{args}}

# Speed benchmark against the fixture pages; prints p50 and worst per metric.
bench *args: build
  mise exec -- bun run --filter '@open-semantic-zoom/extension' bench {{args}}

# Sign in with ChatGPT from the terminal so e2e and bench can call the model.
sign-in:
  mise exec -- bun run --filter '@open-semantic-zoom/extension' sign-in
