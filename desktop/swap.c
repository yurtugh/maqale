// Unprivileged helper. Both bundles stay intact if the volume refuses the swap.
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <sys/wait.h>
#include <signal.h>
#include <errno.h>

static int run(const char *exe, const char *flag, const char *bundle) {
  pid_t child = fork();
  if (child == 0) {
    execl(exe, exe, flag, bundle, (char *)NULL);
    _exit(127);
  }
  int status;
  return child > 0 && waitpid(child, &status, 0) == child &&
         WIFEXITED(status) && WEXITSTATUS(status) == 0;
}
int main(int argc, char **argv) {
  if (argc != 5) return 1;
  pid_t parent = atoi(argv[1]);
  if (parent <= 1) return 1;
  for (int i = 0; i < 300 && kill(parent, 0) == 0; i++) usleep(100000);
  if (kill(parent, 0) == 0 || errno != ESRCH) return 2;
  const char *current = argv[2], *next = argv[3];
  int swapped = run("/usr/bin/codesign", "--verify", next) &&
                renamex_np(current, next, RENAME_SWAP) == 0;
  if (atoi(argv[4]) && !run("/usr/bin/open", "-a", current) && swapped) {
    if (renamex_np(current, next, RENAME_SWAP) == 0) run("/usr/bin/open", "-a", current);
    return 3;
  }
  return swapped ? 0 : 4;
}
