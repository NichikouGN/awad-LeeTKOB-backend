#include <iostream>
using namespace std;

static int trialDivisors[200];

int main() {
    int n;
    cin >> n;

    int divisorCount = 0;
    for (int candidate = 2; candidate <= 1000; ++candidate) {
        bool primeDivisor = true;
        for (int i = 0; i < divisorCount; ++i) {
            if (trialDivisors[i] > candidate / trialDivisors[i]) {
                break;
            }
            if (candidate % trialDivisors[i] == 0) {
                primeDivisor = false;
                break;
            }
        }
        if (primeDivisor) {
            trialDivisors[divisorCount++] = candidate;
        }
    }

    bool first = true;
    for (int candidate = 2; candidate <= n; ++candidate) {
        bool prime = true;
        for (int i = 0; i < divisorCount; ++i) {
            if (trialDivisors[i] > candidate / trialDivisors[i]) {
                break;
            }
            if (candidate % trialDivisors[i] == 0) {
                prime = false;
                break;
            }
        }
        if (prime) {
            if (!first) {
                cout << ' ';
            }
            cout << candidate;
            first = false;
        }
    }
    cout << '\n';
}
