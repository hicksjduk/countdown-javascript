const { match } = require("assert")
const winston = require("winston")
winston.add(new winston.transports.Console())
const log = message => winston.log('info', message)

function solve(target, ...numbers) {
    log('------------------------------')
    log(`Target: ${target}, numbers: ${numbers.join(", ")}`)
    const [answer, time] = doTimed(solver(target, numbers))
    log(`Finished in ${time}ms`)
    if (!answer)
        log("No solution found")
    log('------------------------------')
    return answer
}

function solver(target, numbers) {
    return () => {
        const nums = numbers.map(n => number(n))
        const better = betterChecker(target)
        let answer = null
        const difference = differenceFromTarget(target)
        const differenceInRange = e => difference(e) <= 10
        for (const permutation of permute(nums))
            for (const expr of expressions(permutation)) {
                if (!differenceInRange(expr))
                    continue
                if (answer) 
                    if (better(answer, expr) === answer)
                        continue
                log(`${expr.string()} = ${expr.value}`)
                answer = expr
            }
        return answer
    }
}

function doTimed(func) {
    const start = new Date().getTime()
    const result = func()
    const end = new Date().getTime()
    return [result, end - start]
}

function* permute(arr) {
    if (arr.length == 1)
        yield arr
    else if (arr.length) {
        const used = usedChecker(e => e.value)
        for (let i = 0; i < arr.length; i++) {
            const value = arr[i]
            if (!used(value)) {
                yield [value]
                const others = [...arr.slice(0, i), ...arr.slice(i + 1)]
                for (const perm of permute(others))
                    yield [value, ...perm]
            }
        }
    }
}

function usedChecker(idGenerator) {
    const usedIds = new Set()
    return value => {
        const id = idGenerator(value)
        if (usedIds.has(id))
            return true
        usedIds.add(id)
        return false
    }
}

function* expressions(permutation) {
    if (permutation.length == 1) 
        yield permutation[0]
    else if (permutation.length) {
        for (let i = 1; i < permutation.length; i++)
            for (const leftOperand of expressions(permutation.slice(0, i))) {
                const combiners = combinersUsing(leftOperand)
                for (const rightOperand of expressions(permutation.slice(i)))
                    for (const combine of combiners) {
                        const expr = combine(rightOperand)
                        if (expr)
                            yield expr
                    }
            }
    }
}

function differenceFromTarget(target) {
    return expr => Math.abs(target - expr.value)
}

function betterChecker(target) {
    const fieldExtractors = [differenceFromTarget(target), 
        e => e.numbers.length, e => e.parentheses]
    return (a, b) => {
        for (let e = 0; e < fieldExtractors.length; e++) {
            const [valueA, valueB] = [a, b].map(fieldExtractors[e])
            if (valueA != valueB)
                return valueA < valueB ? a : b
        }
        return a
    }
}

const Priority = "LOW HIGH ATOMIC".split(" ").reduce(
    (obj, key, priority) => {
        obj[key] = priority
        return obj
    }, {})

function number(num) {
    return {
        value: num,
        numbers: [num],
        parentheses: 0,
        string: () => `${num}`,
        priority: Priority.ATOMIC
    }
}

const Operator = {
    ADD: {
        symbol: "+", 
        evaluator: (a, b) => a + b, 
        priority: Priority.LOW, 
        commutative: true,
        leftOperandValid: lv => true,
        operandsValid: (lv, rv) => true
    },
    SUBTRACT: {
        symbol: "-", 
        evaluator: (a, b) => a - b, 
        priority: Priority.LOW, 
        commutative: false,
        leftOperandValid: lv => lv >= 3,
        operandsValid: (lv, rv) => lv > rv && lv != rv * 2
    },
    MULTIPLY: {
        symbol: "*", 
        evaluator: (a, b) => a * b, 
        priority: Priority.HIGH, 
        commutative: true,
        leftOperandValid: lv => lv != 1,
        operandsValid: (lv, rv) => rv != 1
    },
    DIVIDE: {
        symbol: "/", 
        evaluator: (a, b) => a / b, 
        priority: Priority.HIGH, 
        commutative: false,
        leftOperandValid: lv => lv != 1,
        operandsValid: (lv, rv) => rv != 1 && lv % rv == 0 && lv != rv ^ 2
    }
}

function expression(leftOperand, operator, rightOperand) {
    return {
        value: operator.evaluator(leftOperand.value, rightOperand.value),
        numbers: [...leftOperand.numbers, ...rightOperand.numbers],
        parentheses: [parenthesiseLeft(operator, leftOperand), 
                      parenthesiseRight(operator, rightOperand)].filter(v => v).length
                      + leftOperand.parentheses + rightOperand.parentheses,
        string: () => toString(leftOperand, operator, rightOperand),
        priority: operator.priority
    }
}

function toString(leftOperand, operator, rightOperand) {
    return [
        parenthesiseLeft(operator, leftOperand) ? `(${leftOperand.string()})` : `${leftOperand.string()}`,
        operator.symbol,
        parenthesiseRight(operator, rightOperand) ? `(${rightOperand.string()})` : `${rightOperand.string()}`
    ].join(" ")
}

function parenthesiseLeft(operator, leftOperand) {
    return leftOperand.priority < operator.priority
}

function parenthesiseRight(operator, rightOperand) {
    return rightOperand.priority < operator.priority ||
    (rightOperand.priority == operator.priority && !operator.commutative)
}

function combinersUsing(leftOperand) {
    return Object.values(Operator)
        .filter(o => o.leftOperandValid(leftOperand.value))
        .map(o => combiner(o, leftOperand))
}

function combiner(op, leftOperand) {
    return rightOperand => {
        if (op.operandsValid(leftOperand.value, rightOperand.value))
            return expression(leftOperand, op, rightOperand)
        return null
    }

}

module.exports = solve