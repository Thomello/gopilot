package events

import (
	"context"
	"sync"
)

// EventName identifies a GoPilot lifecycle hook (mirroring Voyager's src/Events/*).
type EventName string

const (
	BreadAdded        EventName = "bread.added"
	BreadUpdated      EventName = "bread.updated"
	BreadDeleted      EventName = "bread.deleted"
	BreadDataAdded    EventName = "bread.data.added"
	BreadDataUpdated  EventName = "bread.data.updated"
	BreadDataDeleted  EventName = "bread.data.deleted"
	BreadDataRestored EventName = "bread.data.restored"
	TableAdded        EventName = "table.added"
	TableUpdated      EventName = "table.updated"
	TableDeleted      EventName = "table.deleted"
	MediaFileAdded    EventName = "media.file.added"
	FileDeleted       EventName = "media.file.deleted"
	SettingUpdated    EventName = "setting.updated"
	AlertsCollecting  EventName = "alerts.collecting"
)

// Payload carries structured event data to listeners.
type Payload struct {
	Name    EventName
	Data    any
	Meta    map[string]any
}

// Listener handles an emitted GoPilot event.
type Listener func(ctx context.Context, payload Payload) error

// Bus is a thread-safe in-process event dispatcher for GoPilot extensibility.
type Bus struct {
	mu        sync.RWMutex
	listeners map[EventName][]Listener
}

func NewBus() *Bus {
	return &Bus{
		listeners: make(map[EventName][]Listener),
	}
}

// Listen registers a listener for one or more event names.
func (b *Bus) Listen(name EventName, fn Listener) {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.listeners[name] = append(b.listeners[name], fn)
}

// Dispatch invokes all listeners registered for name in order.
func (b *Bus) Dispatch(ctx context.Context, name EventName, data any, meta ...map[string]any) error {
	b.mu.RLock()
	fns := append([]Listener(nil), b.listeners[name]...)
	b.mu.RUnlock()

	var m map[string]any
	if len(meta) > 0 {
		m = meta[0]
	}

	payload := Payload{Name: name, Data: data, Meta: m}
	for _, fn := range fns {
		if err := fn(ctx, payload); err != nil {
			return err
		}
	}
	return nil
}
