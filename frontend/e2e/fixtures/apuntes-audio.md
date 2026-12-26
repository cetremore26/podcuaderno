# Modelo relacional

## Tablas

Una tabla organiza los datos en filas y columnas. Cada fila guarda un registro, por ejemplo un alumno, y cada columna guarda un atributo de ese registro, como su nombre, su correo o su fecha de nacimiento. Todas las filas de una tabla tienen las mismas columnas.

## Llaves

Una llave primaria identifica cada fila de una tabla sin repetirse nunca. Una llave foránea es una columna que guarda la llave primaria de otra tabla, y así relaciona las dos tablas: por ejemplo, cada inscripción guarda el código del alumno y el del curso.

## Consultas

Una consulta pide a la base de datos las filas que cumplen una condición. Se escribe con el lenguaje de consultas y puede unir varias tablas por sus llaves, ordenar el resultado, agruparlo y contar cuántas filas quedan en cada grupo.

# Normalización

## Primera forma normal

Una tabla está en primera forma normal cuando cada celda guarda un solo valor y no hay grupos que se repitan. Si un alumno tiene varios teléfonos, no se escriben todos en la misma celda: se guardan en otra tabla, con una fila por teléfono.

## Segunda forma normal

Una tabla está en segunda forma normal cuando ya cumple la primera y cada columna que no es parte de la llave depende de la llave completa, no solo de una parte de ella. Así se evita repetir datos que pertenecen a otra cosa.

## Tercera forma normal

Una tabla está en tercera forma normal cuando ya cumple la segunda y ninguna columna depende de otra columna que no sea la llave. Si la ciudad depende del código postal, la relación entre ambos se guarda en una tabla aparte.
