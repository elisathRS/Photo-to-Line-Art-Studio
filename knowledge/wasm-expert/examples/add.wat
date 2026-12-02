;; Text form of add.wasm (the binary was assembled by hand; see 01-instantiate-streaming-mime.html).
(module
  (func (export "add") (param i32 i32) (result i32)
    local.get 0
    local.get 1
    i32.add))
