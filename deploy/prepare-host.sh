#!/usr/bin/env bash
# One-time operator action, outside Actions. Never loads Nginx or changes sshd.
set -euo pipefail
umask 022
account=portfolio-deploy
home=/var/lib/portfolio-deploy
store=/srv/portfolio
lib=/usr/local/lib/portfolio
src=$(cd -- "$(dirname -- "$0")" && pwd)

fail() { printf '%s\n' "$*" >&2; exit 1; }

[[ $# == 2 || $# == 3 ]] || fail 'usage: --render-key KEY.pub | --initialize KEY.pub CURRENT_PUBLIC_INDEX'
[[ $1 == --render-key && $# == 2 || $1 == --initialize && $# == 3 ]] || fail 'invalid arguments'
[[ -f $2 ]] || fail 'provide a dedicated public key'
mapfile -t lines < "$2"
[[ ${#lines[@]} == 1 ]] || fail 'expected a single public key'
read -r kind body _ <<< "${lines[0]}"
[[ $kind == ssh-ed25519 && $body =~ ^[a-zA-Z0-9+/]+=*$ ]] || fail 'expected an Ed25519 public key'
printf '%s %s\n' "$kind" "$body" | ssh-keygen -l -f - >/dev/null
entry="restrict,command=\"/usr/bin/python3 -I -B $lib/controller.py\" $kind $body"
if [[ $1 == --render-key ]]; then
    printf '%s\n' "$entry"
    exit 0
fi

[[ $EUID == 0 && -s $3 && -f $3 ]] || fail 'requires root and a reviewed public welcome page'
for path in "$store" "$lib" "$home"; do
    [[ ! -e $path && ! -L $path ]] || fail 'existing install or partial initialization, inspect before continuing'
done
if getent passwd "$account" >/dev/null || getent group "$account" >/dev/null; then
    fail 'identity already exists, inspect before continuing'
fi
/usr/bin/python3 -I -B -c 'import sys; sys.exit(sys.version_info < (3, 10))'
useradd --system --user-group --home-dir "$home" --no-create-home --shell /bin/sh "$account"
install -d -o root -g root -m 0755 "$lib" "$home" "$home/.ssh"
install -o root -g root -m 0644 "$src/controller.py" "$lib/controller.py"
install -d -o "$account" -g "$account" -m 0755 "$store"
runuser -u "$account" -- /usr/bin/python3 -I -B "$lib/controller.py" init < "$3"
printf '%s\n' "$entry" > "$home/.ssh/authorized_keys"
printf '%s\n' 'Controller initialized at initial. Review both Nginx snippets separately.'
