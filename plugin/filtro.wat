;; Bianco e nero intelligente: filtro per PhotoCraft (ABI plug-in v1).
;; build.mjs aggiunge i dati: manifest (@MANIFEST) e chiavi dei parametri (@K_nome = offset, @L_nome = lunghezza).
(module
  (memory (export "memory") 1)
  (global $stile (mut i32) (i32.const 0))
  (global $rossi (mut f32) (f32.const 0))
  (global $gialli (mut f32) (f32.const 0))
  (global $verdi (mut f32) (f32.const 0))
  (global $ciani (mut f32) (f32.const 0))
  (global $blu (mut f32) (f32.const 0))
  (global $magenta (mut f32) (f32.const 0))
  (global $nero (mut f32) (f32.const 0))
  (global $scala (mut f32) (f32.const 0))
  (global $ombre (mut f32) (f32.const 0))
  (global $mezzi (mut f32) (f32.const 0))
  (global $luci (mut f32) (f32.const 0))
  (global $contrasto (mut f32) (f32.const 0))

  (func (export "pc_abi_version") (result i32) (i32.const 1))
  (func (export "pc_manifest") (result i64) (i64.const @MANIFEST))

  (func (export "pc_alloc") (param $size i32) (result i32)
    (local $old i32)
    (local.set $old (memory.grow (i32.add (i32.shr_u (local.get $size) (i32.const 16)) (i32.const 1))))
    (if (result i32) (i32.eq (local.get $old) (i32.const -1))
      (then (i32.const 0))
      (else (i32.shl (local.get $old) (i32.const 16)))))

  ;; Legge l'intero che segue la chiave "nome": nel JSON (0 se manca).
  (func $num (param $p i32) (param $n i32) (param $k i32) (param $kl i32) (result i32)
    (local $i i32) (local $j i32) (local $c i32) (local $neg i32) (local $v i32)
    (block $trovata
      (loop $cerca
        (if (i32.gt_s (i32.add (local.get $i) (local.get $kl)) (local.get $n)) (then (return (i32.const 0))))
        (local.set $j (i32.const 0))
        (block $diversa
          (loop $conf
            (br_if $trovata (i32.eq (local.get $j) (local.get $kl)))
            (br_if $diversa (i32.ne
              (i32.load8_u (i32.add (local.get $p) (i32.add (local.get $i) (local.get $j))))
              (i32.load8_u (i32.add (local.get $k) (local.get $j)))))
            (local.set $j (i32.add (local.get $j) (i32.const 1)))
            (br $conf)))
        (local.set $i (i32.add (local.get $i) (i32.const 1)))
        (br $cerca)))
    (local.set $i (i32.add (local.get $i) (local.get $kl)))
    (if (i32.and (i32.lt_s (local.get $i) (local.get $n)) (i32.eq (i32.load8_u (i32.add (local.get $p) (local.get $i))) (i32.const 45)))
      (then (local.set $neg (i32.const 1)) (local.set $i (i32.add (local.get $i) (i32.const 1)))))
    (block $fine
      (loop $cifre
        (br_if $fine (i32.ge_s (local.get $i) (local.get $n)))
        (local.set $c (i32.sub (i32.load8_u (i32.add (local.get $p) (local.get $i))) (i32.const 48)))
        (br_if $fine (i32.gt_u (local.get $c) (i32.const 9)))
        (local.set $v (i32.add (i32.mul (local.get $v) (i32.const 10)) (local.get $c)))
        (local.set $i (i32.add (local.get $i) (i32.const 1)))
        (br $cifre)))
    (if (result i32) (local.get $neg) (then (i32.sub (i32.const 0) (local.get $v))) (else (local.get $v))))

  ;; 1 se il testo (k, kl) compare nel JSON.
  (func $contiene (param $p i32) (param $n i32) (param $k i32) (param $kl i32) (result i32)
    (local $i i32) (local $j i32)
    (loop $cerca
      (if (i32.gt_s (i32.add (local.get $i) (local.get $kl)) (local.get $n)) (then (return (i32.const 0))))
      (local.set $j (i32.const 0))
      (block $diversa
        (loop $conf
          (if (i32.eq (local.get $j) (local.get $kl)) (then (return (i32.const 1))))
          (br_if $diversa (i32.ne
            (i32.load8_u (i32.add (local.get $p) (i32.add (local.get $i) (local.get $j))))
            (i32.load8_u (i32.add (local.get $k) (local.get $j)))))
          (local.set $j (i32.add (local.get $j) (i32.const 1)))
          (br $conf)))
      (local.set $i (i32.add (local.get $i) (i32.const 1)))
      (br $cerca))
    (i32.const 0))

  ;; Stile scelto: 1, 2, 3..., oppure 0 se manuale.
  (func $trova_stile (param $p i32) (param $n i32) (result i32)
@STILI
    (i32.const 0))

  ;; Parametro -> frazione. Con uno stile standard il cursore vale come scostamento dal suo valore iniziale.
  (func $pct (param $p i32) (param $n i32) (param $k i32) (param $kl i32) (param $riga i32) (result f32)
    (local $v i32)
    (local.set $v (call $num (local.get $p) (local.get $n) (local.get $k) (local.get $kl)))
    (if (global.get $stile) (then
      (local.set $v (i32.add (local.get $v) (i32.sub
        (i32.load8_s (i32.add (local.get $riga) (global.get $stile)))
        (i32.load8_s (local.get $riga)))))
      (if (i32.lt_s (local.get $v) (i32.load8_s (i32.add (local.get $riga) (i32.const @MINIMO)))) (then (local.set $v (i32.load8_s (i32.add (local.get $riga) (i32.const @MINIMO))))))
      (if (i32.and (i32.lt_s (i32.load8_s (i32.add (local.get $riga) (i32.const @MASSIMO))) (i32.const 127)) (i32.gt_s (local.get $v) (i32.load8_s (i32.add (local.get $riga) (i32.const @MASSIMO)))))
        (then (local.set $v (i32.load8_s (i32.add (local.get $riga) (i32.const @MASSIMO))))))))
    (f32.div (f32.convert_i32_s (local.get $v)) (f32.const 100)))

  (func $clamp (param $v f32) (result f32)
    (f32.min (f32.const 1) (f32.max (f32.const 0) (local.get $v))))

  ;; min + (medio-min)*peso secondario + (max-medio)*peso primario
  (func $mix3 (param $max f32) (param $mid f32) (param $min f32) (param $prim f32) (param $sec f32) (result f32)
    (f32.add (local.get $min) (f32.add
      (f32.mul (f32.sub (local.get $mid) (local.get $min)) (local.get $sec))
      (f32.mul (f32.sub (local.get $max) (local.get $mid)) (local.get $prim)))))

  (func $grigio (param $r f32) (param $g f32) (param $b f32) (result f32)
    (if (i32.and (f32.ge (local.get $r) (local.get $g)) (f32.ge (local.get $r) (local.get $b)))
      (then
        (if (f32.ge (local.get $g) (local.get $b))
          (then (return (call $mix3 (local.get $r) (local.get $g) (local.get $b) (global.get $rossi) (global.get $gialli)))))
        (return (call $mix3 (local.get $r) (local.get $b) (local.get $g) (global.get $rossi) (global.get $magenta)))))
    (if (f32.ge (local.get $g) (local.get $b))
      (then
        (if (f32.ge (local.get $r) (local.get $b))
          (then (return (call $mix3 (local.get $g) (local.get $r) (local.get $b) (global.get $verdi) (global.get $gialli)))))
        (return (call $mix3 (local.get $g) (local.get $b) (local.get $r) (global.get $verdi) (global.get $ciani)))))
    (if (f32.ge (local.get $g) (local.get $r))
      (then (return (call $mix3 (local.get $b) (local.get $g) (local.get $r) (global.get $blu) (global.get $ciani)))))
    (call $mix3 (local.get $b) (local.get $r) (local.get $g) (global.get $blu) (global.get $magenta)))

  ;; Curva tonale monotona: punti nero/bianco, mezzitoni, ombre, luci, contrasto.
  (func $tono (param $v f32) (result f32)
    (local $u f32)
    (local.set $v (call $clamp (f32.mul (f32.sub (local.get $v) (global.get $nero)) (global.get $scala))))
    (local.set $v (f32.div (local.get $v)
      (f32.add (f32.const 1) (f32.mul (global.get $mezzi) (f32.sub (f32.const 1) (local.get $v))))))
    (local.set $u (f32.sub (f32.const 1) (local.get $v)))
    (local.set $v (f32.add (local.get $v) (f32.add
      (f32.mul (global.get $ombre) (f32.mul (local.get $v) (f32.mul (local.get $u) (f32.mul (local.get $u) (local.get $u)))))
      (f32.mul (global.get $luci) (f32.mul (local.get $u) (f32.mul (local.get $v) (f32.mul (local.get $v) (local.get $v))))))))
    (call $clamp (f32.add (local.get $v) (f32.mul (global.get $contrasto)
      (f32.sub (f32.mul (f32.mul (local.get $v) (local.get $v)) (f32.sub (f32.const 3) (f32.mul (f32.const 2) (local.get $v)))) (local.get $v))))))

  (func $rumore (param $x i32) (param $y i32) (result f32)
    (local $h i32)
    (local.set $h (i32.add (i32.mul (local.get $x) (i32.const 374761393)) (i32.mul (local.get $y) (i32.const 668265263))))
    (local.set $h (i32.mul (i32.xor (local.get $h) (i32.shr_u (local.get $h) (i32.const 13))) (i32.const 1274126177)))
    (local.set $h (i32.xor (local.get $h) (i32.shr_u (local.get $h) (i32.const 16))))
    (f32.sub (f32.div (f32.convert_i32_s (i32.and (local.get $h) (i32.const 65535))) (f32.const 65535)) (f32.const 0.5)))

  (func (export "pc_filter") (param $buf i32) (param $len i32) (param $w i32) (param $h i32) (param $ch i32) (param $fmt i32) (param $p i32) (param $pl i32) (result i32)
    (local $modo i32) (local $alfa i32) (local $col i32) (local $x i32) (local $y i32) (local $x0 i32) (local $y0 i32) (local $passo i32)
    (local $grana f32) (local $vir f32) (local $v f32) (local $m f32)
    (local.set $modo (i32.and (i32.shr_u (local.get $fmt) (i32.const 16)) (i32.const 255)))
    (local.set $alfa (i32.and (i32.shr_u (local.get $fmt) (i32.const 8)) (i32.const 1)))
    (local.set $col (i32.sub (local.get $ch) (local.get $alfa)))
    ;; Solo RGB, indicizzato o a un canale (grigio, due tonalita, maschera).
    (if (i32.eqz (i32.or (i32.eq (local.get $col) (i32.const 1))
          (i32.and (i32.eq (local.get $col) (i32.const 3)) (i32.or (i32.eq (local.get $modo) (i32.const 3)) (i32.eq (local.get $modo) (i32.const 2))))))
      (then (return (i32.const 2))))
    (global.set $stile (call $trova_stile (local.get $p) (local.get $pl)))
    (global.set $rossi (call $pct (local.get $p) (local.get $pl) (i32.const @K_rossi) (i32.const @L_rossi) (i32.const @R_rossi)))
    (global.set $gialli (call $pct (local.get $p) (local.get $pl) (i32.const @K_gialli) (i32.const @L_gialli) (i32.const @R_gialli)))
    (global.set $verdi (call $pct (local.get $p) (local.get $pl) (i32.const @K_verdi) (i32.const @L_verdi) (i32.const @R_verdi)))
    (global.set $ciani (call $pct (local.get $p) (local.get $pl) (i32.const @K_ciani) (i32.const @L_ciani) (i32.const @R_ciani)))
    (global.set $blu (call $pct (local.get $p) (local.get $pl) (i32.const @K_blu) (i32.const @L_blu) (i32.const @R_blu)))
    (global.set $magenta (call $pct (local.get $p) (local.get $pl) (i32.const @K_magenta) (i32.const @L_magenta) (i32.const @R_magenta)))
    (global.set $nero (call $pct (local.get $p) (local.get $pl) (i32.const @K_nero) (i32.const @L_nero) (i32.const @R_nero)))
    (global.set $scala (f32.div (f32.const 1) (f32.max (f32.const 0.05)
      (f32.sub (call $pct (local.get $p) (local.get $pl) (i32.const @K_bianco) (i32.const @L_bianco) (i32.const @R_bianco)) (global.get $nero)))))
    (global.set $ombre (call $pct (local.get $p) (local.get $pl) (i32.const @K_ombre) (i32.const @L_ombre) (i32.const @R_ombre)))
    ;; mezzitoni m: coefficiente 1/b - 2 con b = 0.5 + m/4
    (global.set $mezzi (f32.sub (f32.div (f32.const 1) (f32.add (f32.const 0.5) (f32.mul (f32.const 0.25)
      (call $pct (local.get $p) (local.get $pl) (i32.const @K_mezzitoni) (i32.const @L_mezzitoni) (i32.const @R_mezzitoni))))) (f32.const 2)))
    (global.set $luci (call $pct (local.get $p) (local.get $pl) (i32.const @K_luci) (i32.const @L_luci) (i32.const @R_luci)))
    (global.set $contrasto (call $pct (local.get $p) (local.get $pl) (i32.const @K_contrasto) (i32.const @L_contrasto) (i32.const @R_contrasto)))
    (local.set $grana (call $pct (local.get $p) (local.get $pl) (i32.const @K_grana) (i32.const @L_grana) (i32.const @R_grana)))
    (local.set $vir (f32.mul (f32.const 0.35) (call $pct (local.get $p) (local.get $pl) (i32.const @K_viraggio) (i32.const @L_viraggio) (i32.const @R_viraggio))))
    (local.set $x0 (call $num (local.get $p) (local.get $pl) (i32.const @K_x) (i32.const @L_x)))
    (local.set $y0 (call $num (local.get $p) (local.get $pl) (i32.const @K_y) (i32.const @L_y)))
    (local.set $passo (i32.shl (local.get $ch) (i32.const 2)))
    (block $finito
      (loop $righe
        (br_if $finito (i32.ge_s (local.get $y) (local.get $h)))
        (local.set $x (i32.const 0))
        (block $fine_riga
          (loop $pixel
            (br_if $fine_riga (i32.ge_s (local.get $x) (local.get $w)))
            (block $salta
              (if (local.get $alfa) (then
                (br_if $salta (f32.le (f32.load (i32.add (local.get $buf) (i32.shl (local.get $col) (i32.const 2)))) (f32.const 0)))))
              (if (i32.eq (local.get $col) (i32.const 3))
                (then (local.set $v (call $grigio (f32.load (local.get $buf)) (f32.load offset=4 (local.get $buf)) (f32.load offset=8 (local.get $buf)))))
                (else (local.set $v (f32.load (local.get $buf)))))
              (local.set $v (call $tono (local.get $v)))
              (local.set $m (f32.mul (local.get $v) (f32.sub (f32.const 1) (local.get $v))))
              (if (f32.gt (local.get $grana) (f32.const 0)) (then
                (local.set $v (call $clamp (f32.add (local.get $v) (f32.mul (f32.mul (local.get $grana) (local.get $m))
                  (call $rumore (i32.add (local.get $x0) (local.get $x)) (i32.add (local.get $y0) (local.get $y)))))))))
              (if (i32.eq (local.get $col) (i32.const 3))
                (then
                  (local.set $m (f32.mul (local.get $m) (local.get $vir)))
                  (f32.store (local.get $buf) (call $clamp (f32.add (local.get $v) (local.get $m))))
                  (f32.store offset=4 (local.get $buf) (call $clamp (f32.add (local.get $v) (f32.mul (local.get $m) (f32.const 0.15)))))
                  (f32.store offset=8 (local.get $buf) (call $clamp (f32.sub (local.get $v) (local.get $m)))))
                (else (f32.store (local.get $buf) (local.get $v)))))
            (local.set $buf (i32.add (local.get $buf) (local.get $passo)))
            (local.set $x (i32.add (local.get $x) (i32.const 1)))
            (br $pixel)))
        (local.set $y (i32.add (local.get $y) (i32.const 1)))
        (br $righe)))
    (i32.const 0)))
