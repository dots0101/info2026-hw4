/* Host-side exercise: bounded wireless transmit lifecycle, no board or RTOS.
 * The event loop serializes source events. An ISR must queue its sampled time
 * and hardware cookie. No pointer sharing or concurrent entry is modeled.
 * Built with Codex. Tests and assumptions in the accompanying README.
 */
#include <assert.h>
#include <inttypes.h>
#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>

enum event { SUBMIT, OK, FAIL, POLL };
enum action { IDLE, STARTED, COMPLETE, IO_ERROR, TIMEOUT, BUSY, STALE, LIMIT };
typedef struct { bool pending; uint32_t began; uint32_t cookie; } tx;
enum { BUDGET = 8 };

static enum action step(tx *s, enum event e, uint32_t stamp, uint32_t tag) {
    /* Deadline wins at equality. An expired request emits only TIMEOUT.
       A concurrent submit is not accepted and must be retried explicitly. */
    if (s->pending && (uint32_t)(stamp - s->began) >= BUDGET) {
        s->pending = false;
        return TIMEOUT;
    }
    if (e == SUBMIT) {
        if (s->pending) return BUSY;
        if (s->cookie == UINT32_MAX) return LIMIT;
        ++s->cookie;
        s->began = stamp;
        s->pending = true;
        return STARTED;
    }
    if (e == POLL) return IDLE;
    if (!s->pending || s->cookie != tag) return STALE;
    s->pending = false;
    return e == OK ? COMPLETE : IO_ERROR;
}

#ifdef TX_TEST
/* Independent timeline uses an absolute 64-bit deadline. */
typedef struct { bool active; uint64_t until; uint32_t id; } model;
static enum action reference(model *r, enum event e, uint64_t t, uint32_t tag) {
    if (r->active && t >= r->until) { r->active = false; return TIMEOUT; }
    switch (e) {
    case POLL: return IDLE;
    case SUBMIT:
        if (r->active) return BUSY;
        if (r->id == UINT32_MAX) return LIMIT;
        r->active = true;
        r->until = t + BUDGET;
        r->id++;
        return STARTED;
    case FAIL: case OK:
        if (r->active && tag == r->id) {
            r->active = false;
            return e == OK ? COMPLETE : IO_ERROR;
        }
        return STALE;
    }
    assert(false); return IDLE;
}
static uint64_t paths, edges;
static void walk(tx s, model m, uint64_t now, int depth) {
    static const struct { enum event e; unsigned dt; bool old; } tests[] = {
        {SUBMIT,0,false}, {OK,1,false}, {FAIL,1,false}, {OK,1,true},
        {POLL,7,false}, {POLL,8,false}, {OK,8,false}, {SUBMIT,9,false}
    };
    if (!depth) { ++paths; return; }
    for (size_t k=0; k<sizeof tests/sizeof *tests; ++k) {
        tx next=s;
        model want=m;
        uint64_t t=now+tests[k].dt;
        uint32_t id=tests[k].old && m.id ? m.id-1 : m.id;
        enum action a=step(&next,tests[k].e,(uint32_t)t,id);
        enum action b=reference(&want,tests[k].e,t,id);
        assert(a==b && next.pending==want.active && next.cookie==want.id);
        ++edges;
        walk(next,want,t,depth-1);
    }
}
int main(void) {
    tx s={0};
    assert(step(&s,SUBMIT,UINT32_MAX-3,0)==STARTED);
    assert(step(&s,POLL,3,0)==IDLE);
    assert(step(&s,OK,4,1)==TIMEOUT);
    assert(step(&s,SUBMIT,4,0)==STARTED);
    assert(step(&s,OK,5,1)==STALE);
    assert(step(&s,OK,6,2)==COMPLETE);
    assert(step(&s,OK,7,2)==STALE);
    s.cookie=UINT32_MAX;
    assert(step(&s,SUBMIT,8,0)==LIMIT);
    walk((tx){0},(model){0},0,5);
    walk((tx){0},(model){0},UINT32_MAX-3,5);
    printf("PASS: %" PRIu64 " traces, %" PRIu64 " transitions, 8 directed checks\n",paths,edges);
}
#endif
