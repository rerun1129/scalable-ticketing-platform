package com.flashorder

import org.springframework.boot.autoconfigure.SpringBootApplication
import org.springframework.boot.runApplication

@SpringBootApplication
class FlashOrderApplication

fun main(args: Array<String>) {
    runApplication<FlashOrderApplication>(*args)
}
