package driver

import (
	"reflect"
	"testing"

	"github.com/edgexfoundry/go-mod-core-contracts/v4/common"
)

// A seed comes from JSON (a float64) or YAML (an int); a value written before - as its native type.
func TestCoerceToValueType(t *testing.T) {
	want := map[string]any{
		common.ValueTypeInt8: int8(3), common.ValueTypeInt16: int16(3), common.ValueTypeInt32: int32(3), common.ValueTypeInt64: int64(3),
		common.ValueTypeUint8: uint8(3), common.ValueTypeUint16: uint16(3), common.ValueTypeUint32: uint32(3), common.ValueTypeUint64: uint64(3),
		common.ValueTypeFloat32: float32(3), common.ValueTypeFloat64: float64(3),
	}
	for valueType, w := range want {
		for _, in := range []any{float64(3), 3, w} {
			got, err := coerceToValueType(valueType, in)
			if err != nil || !reflect.DeepEqual(got, w) {
				t.Errorf("%s from %T: got %T %v, %v", valueType, in, got, got, err)
			}
		}
	}
	if _, err := coerceToValueType(common.ValueTypeFloat32, "0"); err == nil {
		t.Error("a string is not a number")
	}
}
